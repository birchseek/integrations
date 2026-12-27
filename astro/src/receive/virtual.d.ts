declare module "virtual:birchseek/receive" {
  export const handler: import("./post.ts").ArticleHandler;
  export const options: import("./post.ts").PostOptions;
}

declare module "astro:env/server" {
  export const getSecret: (key: string) => string | undefined;
}
