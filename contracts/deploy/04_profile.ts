import * as fs from "fs";
import * as path from "path";
import { DeployFunction } from "hardhat-deploy/types";
import { HardhatRuntimeEnvironment } from "hardhat/types";

// SnitchProfile: each player's save (names, look, practice progress), owned by their wallet.
// npx hardhat deploy --network sepolia --tags Profile
const func: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
  const { deployer } = await hre.getNamedAccounts();
  const chainId = (await hre.ethers.provider.getNetwork()).chainId.toString();
  const profile = await hre.deployments.deploy("SnitchProfile", { from: deployer, log: true });
  console.log(`SnitchProfile on ${hre.network.name}: ${profile.address}`);

  const outDir = path.join(__dirname, "..", "abi");
  fs.writeFileSync(path.join(outDir, "SnitchProfile.json"), JSON.stringify(profile.abi, null, 2) + "\n");
  if (hre.network.name === "hardhat") return;
  const addrFile = path.join(outDir, "addresses.json");
  const addrs = fs.existsSync(addrFile) ? JSON.parse(fs.readFileSync(addrFile, "utf8")) : {};
  addrs[chainId] = { ...(addrs[chainId] ?? {}), SnitchProfile: profile.address, profileBlock: profile.receipt?.blockNumber };
  fs.writeFileSync(addrFile, JSON.stringify(addrs, null, 2) + "\n");
};
export default func;
func.id = "deploy_snitch_profile";
func.tags = ["Profile"];
