import type { LucideIcon } from "lucide-react";
import {
  Activity,
  BarChart3,
  BookOpen,
  Bot,
  Building2,
  Inbox,
  LayoutDashboard,
  MessageSquare,
  Plug,
  Smartphone,
  UserCog,
  Users,
  Workflow,
} from "lucide-react";

export type NavGroup =
  | "Overview"
  | "Customers & Engagement"
  | "Retention & Channels"
  | "AI & Settings";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  group: NavGroup;
  platformAdminOnly?: boolean;
}

export const DASHBOARD_NAV_ITEMS: NavItem[] = [
  {
    label: "Overview",
    href: "/overview",
    icon: LayoutDashboard,
    group: "Overview",
  },
  {
    label: "Analytics",
    href: "/analytics",
    icon: BarChart3,
    group: "Overview",
  },
  {
    label: "Customers",
    href: "/customers",
    icon: Users,
    group: "Customers & Engagement",
  },
  {
    label: "Engagement",
    href: "/engagement",
    icon: Activity,
    group: "Customers & Engagement",
  },
  {
    label: "Conversations",
    href: "/conversations",
    icon: MessageSquare,
    group: "Customers & Engagement",
  },
  {
    label: "Retention",
    href: "/retention",
    icon: Workflow,
    group: "Retention & Channels",
  },
  {
    label: "Integrations",
    href: "/integrations",
    icon: Plug,
    group: "Retention & Channels",
  },
  {
    label: "WhatsApp",
    href: "/whatsapp",
    icon: Smartphone,
    group: "Retention & Channels",
  },
  {
    label: "Knowledge Base",
    href: "/knowledge-base",
    icon: BookOpen,
    group: "AI & Settings",
  },
  {
    label: "AI Assistant",
    href: "/ai-assistant",
    icon: Bot,
    group: "AI & Settings",
  },
  {
    label: "Leads",
    href: "/leads",
    icon: Inbox,
    group: "AI & Settings",
    platformAdminOnly: true,
  },
  {
    label: "Business Settings",
    href: "/business-settings",
    icon: Building2,
    group: "AI & Settings",
  },
  {
    label: "Account Settings",
    href: "/account-settings",
    icon: UserCog,
    group: "AI & Settings",
  },
];

export const NAV_GROUPS: NavGroup[] = [
  "Overview",
  "Customers & Engagement",
  "Retention & Channels",
  "AI & Settings",
];
