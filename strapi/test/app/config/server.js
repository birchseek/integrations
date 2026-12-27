module.exports = ({ env }) => ({
  host: "127.0.0.1",
  port: env.int("PORT"),
  url: env("PUBLIC_URL", ""),
  app: { keys: ["test-key-1", "test-key-2"] },
});
