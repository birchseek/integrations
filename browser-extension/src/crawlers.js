/** @import { Crawler } from "./types.js" */

/**
 * The crawlers of the AI assistants and model makers, each from its vendor's own
 * documentation. `mayIgnore`: the vendor says that it may not follow robots.txt,
 * or makes no promise.
 *
 * @type {Crawler[]}
 */
export const CRAWLERS = [
  { token: "OAI-SearchBot", product: "ChatGPT search", role: "search", assistant: "ChatGPT" },
  { token: "Googlebot", product: "Google Search, AI Overviews and AI Mode", role: "search" },
  { token: "Bingbot", product: "Bing and Copilot", role: "search", assistant: "Copilot" },
  { token: "PerplexityBot", product: "Perplexity search", role: "search", assistant: "Perplexity" },
  { token: "Claude-SearchBot", product: "Claude search", role: "search", assistant: "Claude" },
  { token: "Applebot", product: "Siri, Spotlight and Safari", role: "search", fallsBackTo: "Googlebot" },
  { token: "Meta-WebIndexer", product: "Meta AI search", role: "search" },
  { token: "Amzn-SearchBot", product: "Alexa and Amazon search", role: "search" },
  { token: "DuckAssistBot", product: "DuckDuckGo AI answers", role: "search" },
  { token: "MistralAI-Index", product: "Mistral search", role: "search" },
  { token: "ChatGPT-User", product: "ChatGPT", role: "user", assistant: "ChatGPT", mayIgnore: true },
  { token: "Perplexity-User", product: "Perplexity", role: "user", assistant: "Perplexity", mayIgnore: true },
  { token: "Claude-User", product: "Claude", role: "user", assistant: "Claude" },
  { token: "Meta-ExternalFetcher", product: "Meta AI", role: "user", mayIgnore: true },
  { token: "Amzn-User", product: "Alexa", role: "user", mayIgnore: true },
  { token: "MistralAI-User", product: "Mistral Vibe", role: "user" },
  { token: "GPTBot", product: "OpenAI models", role: "training" },
  { token: "Google-Extended", product: "Gemini models", role: "training" },
  { token: "ClaudeBot", product: "Claude models", role: "training" },
  { token: "Applebot-Extended", product: "Apple models", role: "training" },
  { token: "Meta-ExternalAgent", product: "Meta models", role: "training" },
  { token: "Amazonbot", product: "Amazon products and models", role: "training" },
  { token: "MistralAI-Training", product: "Mistral models", role: "training" },
  { token: "CCBot", product: "Open web dataset", role: "training" },
  { token: "Bytespider", product: "ByteDance products", role: "training", mayIgnore: true },
];
