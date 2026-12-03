import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { expect } from "chai";
import { ethers } from "hardhat";
import type { SnitchProfile } from "../../types";

// stars: 2 bits per chapter, chapter 0 lowest
const pack = (perChapter: number[]) => perChapter.reduce((acc, s, c) => acc | (s << (2 * c)), 0);
const clue = (chapter: number, job: number) => 1n << BigInt(chapter * 8 + job);

describe("SnitchProfile: the save that follows the wallet", function () {
  let profile: SnitchProfile;
  let alice: HardhatEthersSigner, bob: HardhatEthersSigner;

  beforeEach(async () => {
    [alice, bob] = await ethers.getSigners();
    profile = (await (await ethers.getContractFactory("SnitchProfile")).deploy()) as unknown as SnitchProfile;
  });

  it("starts empty", async () => {
    const p = await profile.profileOf(alice.address);
    expect(p.boss).to.equal("");
    expect(p.updated).to.equal(0n);
  });

  it("saves names and look, and lets them change", async () => {
    await expect(profile.connect(alice).save("Kelvin", "Night Shift", 3, 2)).to.emit(profile, "ProfileSaved").withArgs(alice.address, "Kelvin", "Night Shift", 3, 2);
    await profile.connect(alice).save("Kelvin Ade", "Quiet Money", 1, 3);
    const p = await profile.profileOf(alice.address);
    expect([p.boss, p.crew, p.look, p.tag]).to.deep.equal(["Kelvin Ade", "Quiet Money", 1n, 3n]);
    expect(p.updated).to.be.greaterThan(0n);
  });

  it("keeps each player's save to themselves", async () => {
    await profile.connect(alice).save("Kelvin", "Night Shift", 0, 1);
    await profile.connect(bob).save("Rosa", "Low Tide", 1, 3);
    expect((await profile.profileOf(alice.address)).boss).to.equal("Kelvin");
    expect((await profile.profileOf(bob.address)).boss).to.equal("Rosa");
  });

  it("takes names of 2 to 64 bytes, including non-Latin letters", async () => {
    await expect(profile.connect(alice).save("K", "Night Shift", 0, 0)).to.be.revertedWithCustomError(profile, "BadName");
    await expect(profile.connect(alice).save("Kelvin", "", 0, 0)).to.be.revertedWithCustomError(profile, "BadName");
    await expect(profile.connect(alice).save("x".repeat(65), "Crew", 0, 0)).to.be.revertedWithCustomError(profile, "BadName");
    await profile.connect(alice).save("Adébáyọ̀", "Ọmọ Ọlọ́run", 0, 0);
    expect((await profile.profileOf(alice.address)).boss).to.equal("Adébáyọ̀");
    await profile.connect(alice).save("黑社会的老大哥哥", "東京ナイトシフト夜の部", 0, 0); // 16 letters at 3 bytes each
    expect((await profile.profileOf(alice.address)).crew).to.equal("東京ナイトシフト夜の部");
  });

  it("rejects a look or colour that doesn't exist", async () => {
    await expect(profile.connect(alice).save("Kelvin", "Crew", 4, 0)).to.be.revertedWithCustomError(profile, "BadLook");
    await expect(profile.connect(alice).save("Kelvin", "Crew", 0, 4)).to.be.revertedWithCustomError(profile, "BadLook");
  });

  it("only ever raises stars and adds clues", async () => {
    await profile.connect(alice).saveProgress(pack([1, 3, 2]), clue(0, 0) | clue(1, 5));
    // an older device sends less: nothing is lost, and the one new star still counts
    await profile.connect(alice).saveProgress(pack([0, 1, 2, 1]), clue(2, 6));
    for (const [chapter, stars] of [[0, 1], [1, 3], [2, 2], [3, 1], [4, 0]] as const) expect(await profile.starsOf(alice.address, chapter)).to.equal(stars);
    expect((await profile.profileOf(alice.address)).clues).to.equal(clue(0, 0) | clue(1, 5) | clue(2, 6));
  });

  it("stores a whole save in one call", async () => {
    await expect(profile.connect(alice).saveAll("Kelvin", "Night Shift", 2, 0, pack([1, 1]), clue(8, 7)))
      .to.emit(profile, "ProgressSaved")
      .withArgs(alice.address, pack([1, 1]), clue(8, 7));
    const p = await profile.profileOf(alice.address);
    expect([p.boss, p.look, p.stars, p.clues]).to.deep.equal(["Kelvin", 2n, BigInt(pack([1, 1])), clue(8, 7)]);
  });

  it("reads 0 stars for a chapter past the end", async () => {
    await profile.connect(alice).saveProgress(0xffffffff, 0n);
    expect(await profile.starsOf(alice.address, 15)).to.equal(3);
    expect(await profile.starsOf(alice.address, 16)).to.equal(0);
  });
});
