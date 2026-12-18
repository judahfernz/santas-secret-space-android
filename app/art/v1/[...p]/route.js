// The v1 website's pictures (see lib/site/data.js).
import { art } from "@/lib/site/data";
export async function GET(req, { params }) { const { p } = await params; return art(p); }
