// The one icon set for the app's buttons (UI kit v1, 18 Dec 2026; see docs/ui-kit.md). Use <Icon name="share" />.
// Emoji stay for content (a gift on a tag, a game's picture), never as a button's icon.
// 21 Dec 2026 (Judah): the set is now Lucide (lucide.dev, ISC licence, free to use): 1,000+ line icons drawn the same
// way (24px grid, 2px stroke, round ends), so any icon the site needs matches the rest. Ask for one by our name below.
import { Share2, Settings, X, Volume2, VolumeX, Sheet, Users, Gift, Play, Pause, Plus, Check, ChevronRight, ChevronLeft, Bell, MessageCircle,
  House, Gamepad2, User, Trophy, Flag, Eye, Ellipsis, Expand, Megaphone, Sparkles, Tv, Crown, LogOut, Pencil, Trash2, Copy, Link, Mail, Calendar,
  Search, Star, Heart, Shuffle, History, Info, CircleHelp, Mic, Send, Smile, ArrowRightLeft, UserPlus, UserMinus, ShieldCheck, Clock, Dice5, Spade,
  ListTodo, UtensilsCrossed, Plane, StickyNote, Lock, Wallet, Package, Cake, CalendarPlus, Hourglass, PartyPopper, MapPin, RefreshCw, Camera, Video } from "lucide-react";
const P = {
  share: Share2, settings: Settings, close: X, sound: Volume2, "sound-off": VolumeX, chart: Sheet, users: Users, gift: Gift, play: Play, pause: Pause,
  plus: Plus, check: Check, chevron: ChevronRight, back: ChevronLeft, bell: Bell, chat: MessageCircle, home: House, games: Gamepad2, person: User,
  trophy: Trophy, flag: Flag, eye: Eye, more: Ellipsis, expand: Expand, megaphone: Megaphone, sparkles: Sparkles, tv: Tv, crown: Crown,
  "log-out": LogOut, edit: Pencil, delete: Trash2, copy: Copy, link: Link, mail: Mail, calendar: Calendar, search: Search, star: Star, heart: Heart,
  shuffle: Shuffle, history: History, info: Info, help: CircleHelp, mic: Mic, send: Send, smile: Smile, move: ArrowRightLeft, "user-add": UserPlus,
  "user-remove": UserMinus, admin: ShieldCheck, clock: Clock, dice: Dice5, cards: Spade,
  list: ListTodo, food: UtensilsCrossed, travel: Plane, note: StickyNote, lock: Lock, wallet: Wallet, package: Package, cake: Cake,
  "calendar-add": CalendarPlus, hourglass: Hourglass, party: PartyPopper, pin: MapPin, refresh: RefreshCw, camera: Camera, video: Video
};

export function Icon({ name, size = 18, className = "", title }) {
  const C = P[name];
  if (!C) return null;
  return <C className={"ico" + (className ? " " + className : "")} size={size} strokeWidth={2} aria-hidden={title ? undefined : "true"} role={title ? "img" : undefined} aria-label={title} />;
}

// A round icon button (40px). label is required: it's what screen readers say and the tooltip.
export function IconButton({ name, label, onClick, light = false, className = "", ...rest }) {
  return <button type="button" className={"ic-btn" + (light ? " on-light" : "") + (className ? " " + className : "")} aria-label={label} title={label} onClick={onClick} {...rest}><Icon name={name} /></button>;
}

export const ICON_NAMES = Object.keys(P);
