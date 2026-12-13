// Room invites travel as links (/room/:code), so their preview should read as an invite, not as the
// home page. Link previews don't run the app, so the page's meta tags are rewritten here; the game
// itself is the same index.html.

// The Workers runtime provides HTMLRewriter; these are the few parts used here.
interface Tag {
  setAttribute(name: string, value: string): void;
  getAttribute(name: string): string | null;
  setInnerContent(content: string): void;
}
declare class HTMLRewriter {
  on(selector: string, handler: { element(el: Tag): void }): HTMLRewriter;
  transform(response: Response): Response;
}

type Ctx = { request: Request; params: { code?: string | string[] }; env: { ASSETS: { fetch(input: URL | Request | string): Promise<Response> } } };

// COOP/COEP let the FHE WASM run with threads. _headers doesn't cover Functions, so set them here.
const ISOLATION = { "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "credentialless" };

export function invite(raw: string | string[] | undefined) {
  const code = String(Array.isArray(raw) ? raw[0] : (raw ?? ""))
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 12);
  const onChain = /^\d+$/.test(code);
  return {
    code,
    title: code ? `You're invited to table ${code} · SNITCH` : "Play with friends · SNITCH",
    description: onChain ? "Take a seat. Your role is sealed on-chain, for your eyes only. One of you might be the snitch." : "Take a seat. Your role is for your eyes only. One of you might be the snitch.",
  };
}

export const onRequestGet = async ({ request, params, env }: Ctx) => {
  const page = await env.ASSETS.fetch(new URL("/", request.url));
  const { code, title, description } = invite(params.code);
  const url = new URL(`/room/${code}`, request.url).toString();
  const set = (attr: string, value: string) => ({ element: (el: Tag) => el.setAttribute(attr, value) });
  const out = new HTMLRewriter()
    .on("title", { element: (el) => el.setInnerContent(title) })
    .on('meta[property="og:title"], meta[name="twitter:title"]', set("content", title))
    .on('meta[name="description"], meta[property="og:description"], meta[name="twitter:description"]', set("content", description))
    .on('meta[property="og:url"]', set("content", url))
    .on('link[rel="canonical"]', set("href", url))
    // an invite is for the people it was sent to
    .on('meta[name="robots"]', set("content", "noindex, follow, max-image-preview:large"))
    .transform(page);
  const headers = new Headers(out.headers);
  for (const [k, v] of Object.entries(ISOLATION)) headers.set(k, v);
  headers.set("Cache-Control", "public, max-age=0, must-revalidate");
  return new Response(out.body, { status: 200, headers });
};
