export const list = async (e: { url: URL }) => new Response(e.url.search);
export const create = async (e: { url: URL }) => new Response(e.url.search, { status: 201 });
export const remove = async (e: { url: URL }) => new Response(e.url.search, { status: 204 });
