import type { APIRoute } from "astro";
import { feed } from "../../lib/rss";

export const prerender = true;
export const GET: APIRoute = ({ site }) => feed("en", site);
