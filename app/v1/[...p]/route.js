// The v1 website's styles, scripts and page text (see lib/site/data.js).
import { v1text } from "@/lib/site/data";
export async function GET(req, { params }) { const { p } = await params; return v1text(p); }
