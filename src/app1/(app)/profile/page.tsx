import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { cargoLabel, initials } from "@/lib/profile-label";
import { ProfileForm, PasswordForm } from "@/modules/profile/profile-forms";

export default async function ProfilePage() {
  const profile = await requireStaff();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center gap-4">
        <span className="grid size-14 place-items-center rounded-full bg-accent text-xl font-semibold text-white">{initials(profile.full_name)}</span>
        <div>
          <h1 className="text-2xl font-semibold">{profile.full_name}</h1>
          <p className="text-sm text-ink-soft">{cargoLabel(profile)}</p>
        </div>
      </div>
      <ProfileForm
        profile={profile}
        email={user?.email ?? ""}
        roleLabel={profile.role === "admin" ? "Administrador" : "Funcionário"}
      />
      <PasswordForm />
    </div>
  );
}
