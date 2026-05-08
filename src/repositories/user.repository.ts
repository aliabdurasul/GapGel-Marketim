import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import type { Profile } from "@/types/domain.types";

type DB = Database;

export class UserRepository {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  constructor(private db: SupabaseClient<any>) {}

  async findById(id: string): Promise<Profile | null> {
    const { data, error } = await this.db
      .from("profiles")
      .select("*")
      .eq("id", id)
      .single();
    if (error) return null;
    return data as Profile;
  }

  async findByEmail(email: string): Promise<Profile | null> {
    const { data, error } = await this.db
      .from("profiles")
      .select("*")
      .eq("email", email)
      .single();
    if (error) return null;
    return data as Profile;
  }

  async update(
    id: string,
    updates: Database["public"]["Tables"]["profiles"]["Update"]
  ): Promise<Profile | null> {
    const { data, error } = await this.db
      .from("profiles")
      .update(updates)
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return data as Profile;
  }

  async blockUser(id: string): Promise<void> {
    const { error } = await this.db
      .from("profiles")
      .update({ is_blocked: true })
      .eq("id", id);
    if (error) throw error;
  }
}
