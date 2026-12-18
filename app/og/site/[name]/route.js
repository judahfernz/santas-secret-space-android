// Link preview pictures for the public website (18 Dec 2026), kept in og/ on the site-art branch.
import { ogPicture } from "@/lib/site/data";
export async function GET(req, { params }) { const { name } = await params; return ogPicture(name); }
