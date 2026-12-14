import { supabase } from "@/integrations/supabase/client";

// User access control configuration based on roles
export interface UserAccess {
  allowedOMs: string[] | "all";
  /** OMs that stay hidden even when allowedOMs is "all". */
  excludedOMs?: string[];
}

// OMs that the COPAB login must not see
export const COPAB_EXCLUDED_OMS = ["COMRJ", "DABM"];

// All available OMs in the system
export const ALL_OMS = [
  "COPAB",
  "CSUPAB",
  "BAMRJ",
  "CMM",
  "DEPCMRJ",
  "CDAM",
  "DEPSMRJ",
  "DEPSIMRJ",
  "DEPMSMRJ",
  "DEPFMRJ",
  "CDU-BAMRJ",
  "CDU-1DN",
];

// CSUPAB has access to specific OMs under its command (sem DEPCMRJ)
const CSUPAB_OMS = ["CSUPAB", "DEPFMRJ", "DEPMSMRJ", "DEPSIMRJ", "CDU-BAMRJ", "CDU-1DN"];

export const USER_ACCESS_CONFIG: Record<string, UserAccess> = {
  // COPAB vê tudo, exceto COMRJ e DAbM
  COPAB: {
    allowedOMs: "all",
    excludedOMs: COPAB_EXCLUDED_OMS,
  },
  // CSUPAB sees its subordinate OMs
  CSUPAB: {
    allowedOMs: CSUPAB_OMS,
  },
  // Each individual OM only sees its own data
  BAMRJ: { allowedOMs: ["BAMRJ"] },
  CMM: { allowedOMs: ["CMM"] },
  DEPCMRJ: { allowedOMs: ["DEPCMRJ"] },
  CDAM: { allowedOMs: ["CDAM"] },
  DEPSMRJ: { allowedOMs: ["DEPSMRJ"] },
  DEPSIMRJ: { allowedOMs: ["DEPSIMRJ"] },
  DEPMSMRJ: { allowedOMs: ["DEPMSMRJ"] },
  // DEPFMRJ também vê CDU-BAMRJ e CDU-1DN
  DEPFMRJ: { allowedOMs: ["DEPFMRJ", "CDU-BAMRJ", "CDU-1DN"] },
  "CDU-BAMRJ": { allowedOMs: ["CDU-BAMRJ"] },
  "CDU-1DN": { allowedOMs: ["CDU-1DN"] },
  DABM: { allowedOMs: "all" },
  COMRJ: { allowedOMs: ["COMRJ"] },
};

export const getRoleFromEmail = (email?: string | null): string | null => {
  const username = String(email || "").split("@")[0]?.trim().toUpperCase();
  if (!username) return null;
  return USER_ACCESS_CONFIG[username] ? username : null;
};

export const isCopabLogin = (email?: string | null): boolean => getRoleFromEmail(email) === "COPAB";

// Get user role from database
export const getUserRole = async (): Promise<string | null> => {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    const { data: roleData, error } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .single();

    if (error || !roleData) {
      console.log("Auth - No role found for user:", user.id);
      return getRoleFromEmail(user.email);
    }

    return roleData.role;
  } catch (error) {
    console.error("Error getting user role:", error);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      return getRoleFromEmail(session?.user?.email);
    } catch {
      return null;
    }
  }
};

// Sync function for components that need immediate role access
// Uses cached role from localStorage after first fetch
export const getCachedUserRole = (): string | null => {
  return localStorage.getItem("userRole");
};

export const setCachedUserRole = (role: string | null): void => {
  if (role) {
    localStorage.setItem("userRole", role);
  } else {
    localStorage.removeItem("userRole");
  }
};

export const clearCachedUserRole = (): void => {
  localStorage.removeItem("userRole");
};

export const getAllowedOMs = (): string[] | "all" => {
  const currentRole = getCachedUserRole();
  console.log("Auth - currentRole from cache:", currentRole);
  
  if (!currentRole) {
    console.log("Auth - No currentRole, returning empty array (require auth)");
    return [];
  }
  
  const userConfig = USER_ACCESS_CONFIG[currentRole];
  console.log("Auth - userConfig:", userConfig);
  
  const result = userConfig?.allowedOMs || [];
  console.log("Auth - getAllowedOMs result:", result);
  return result;
};

// OMs the current role must not see, even when it has access to everything
export const getExcludedOMs = (): string[] => {
  const currentRole = getCachedUserRole();
  if (!currentRole) return [];
  return USER_ACCESS_CONFIG[currentRole]?.excludedOMs || [];
};

export const isOMVisibleForUser = (om: string): boolean => {
  const excluded = new Set(getExcludedOMs().map((o) => String(o || "").toUpperCase()));
  return !excluded.has(String(om || "").toUpperCase());
};

export const getAvailableOMsForUser = (allOMs: string[]): string[] => {
  const allowedOMs = getAllowedOMs();
  const visible =
    allowedOMs === "all"
      ? allOMs
      : allowedOMs.length === 0
        ? []
        : allOMs.filter((om) => new Set(allowedOMs.map((o) => o.toUpperCase())).has(om.toUpperCase()));

  return visible.filter((om) => isOMVisibleForUser(om));
};

export const filterDataByAllowedOMs = <T extends { om: string }>(
  data: T[],
  allowedOMs: string[] | "all",
): T[] => {
  if (allowedOMs === "all") return data;
  if (allowedOMs.length === 0) return [];

  const allowedUpper = new Set(allowedOMs.map((o) => o.toUpperCase()));
  return data.filter((item) => allowedUpper.has(String(item.om || "").toUpperCase()));
};

export const filterDataForCurrentUser = <T extends { om: string }>(data: T[]): T[] => {
  const allowedOMs = getAllowedOMs();
  return filterDataByAllowedOMs(data, allowedOMs).filter((item) => isOMVisibleForUser(item.om));
};

// Check if user is authenticated
export const isAuthenticated = async (): Promise<boolean> => {
  const { data: { session } } = await supabase.auth.getSession();
  return !!session;
};

// Logout function
export const logout = async (): Promise<void> => {
  clearCachedUserRole();
  await supabase.auth.signOut();
};
