import { AdminFrame } from "./AdminShell";

// Keeps the organizer sidebar in place while pages and tabs change.
export default function OrganizerLayout({ children }) {
  return <AdminFrame>{children}</AdminFrame>;
}
