import adapter from "@sveltejs/adapter-static";

export default { kit: { adapter: adapter(), paths: { base: "/base" }, prerender: { handleHttpError: "ignore" } } };
