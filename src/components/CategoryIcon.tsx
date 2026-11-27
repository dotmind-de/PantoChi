import {
  BookOpen,
  Briefcase,
  Clapperboard,
  Compass,
  Cpu,
  Crown,
  Flame,
  Lamp,
  Landmark,
  MapPin,
  MessageSquareQuote,
  Music,
  PawPrint,
  Shield,
  Smile,
  Sparkles,
  Star,
  Trophy,
  UtensilsCrossed,
  Zap,
} from 'lucide-react';

const ICON_MAP: Record<string, React.ComponentType<{className?: string; style?: React.CSSProperties}>> = {
  Clapperboard,
  MessageSquareQuote,
  UtensilsCrossed,
  Briefcase,
  PawPrint,
  Trophy,
  Lamp,
  MapPin,
  Cpu,
  Music,
  Landmark,
  Smile,
  Sparkles,
  BookOpen,
  Flame,
  Crown,
  Zap,
  Compass,
  Star,
  Shield,
};

export function CategoryIcon({
  name,
  className = 'w-5 h-5',
  color,
}: {
  name: string;
  className?: string;
  color?: string;
}) {
  const Icon = ICON_MAP[name] ?? Sparkles;
  return <Icon className={className} style={color ? {color} : undefined} aria-hidden="true" />;
}
