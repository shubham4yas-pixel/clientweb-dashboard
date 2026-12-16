import type { LucideIcon } from "lucide-react";
import {
  BookOpen,
  Bot,
  Building2,
  Inbox,
  LayoutDashboard,
  MessageSquare,
  Smartphone,
  UserCog,
  Users,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  group: "Operations" | "Automation" | "Administration";
  platformAdminOnly?: boolean;
}

export const DASHBOARD_NAV_ITEMS: NavItem[] = [
  {
    label: "Overview",
    href: "/overview",
    icon: LayoutDashboard,
    group: "Operations",
  },
  {
    label: "Conversations",
    href: "/conversations",
    icon: MessageSquare,
    group: "Operations",
  },
  {
    label: "Customers",
    href: "/customers",
    icon: Users,
    group: "Operations",
  },
  {
    label: "Knowledge Base",
    href: "/knowledge-base",
    icon: BookOpen,
    group: "Automation",
  },
  {
    label: "AI Assistant",
    href: "/ai-assistant",
    icon: Bot,
    group: "Automation",
  },
  {
    label: "WhatsApp",
    href: "/whatsapp",
    icon: Smartphone,
    group: "Automation",
  },
  {
    label: "Leads",
    href: "/leads",
    icon: Inbox,
    group: "Administration",
    platformAdminOnly: true,
  },
  {
    label: "Business Settings",
    href: "/business-settings",
    icon: Building2,
    group: "Administration",
  },
  {
    label: "Account Settings",
    href: "/account-settings",
    icon: UserCog,
    group: "Administration",
  },
];

export const NAV_GROUPS: Array<NavItem["group"]> = [
  "Operations",
  "Automation",
  "Administration",
];
