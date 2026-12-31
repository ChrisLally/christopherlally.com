export interface ForkSyncConfig {
  /** Existing Git remote, or GitHub owner/repo for a remote named upstream. */
  upstream: string;
  branch: string;
  destination?: string;
  mirror?: string;
  /** Additional fork-owned paths for audit reporting only. */
  owned?: string[];
  preserve?: string[];
  references?: Record<string, string>;
  takeUpstream?: string[];
  forbid?: string[];
  rejectCollisions?: string[];
  watch?: string[] | Record<string, string>;
  install?: string;
  check?: string;
}

export function defineConfig(config: ForkSyncConfig): ForkSyncConfig {
  return config;
}
