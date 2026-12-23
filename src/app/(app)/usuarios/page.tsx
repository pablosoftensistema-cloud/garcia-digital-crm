import { requireAdmin } from "@/lib/auth";
import { SectionTabs } from "@/components/section-tabs";
import { SECTION_TABS } from "@/components/nav-items";
import { createClient } from "@/lib/supabase/server";
import { Card, Badge } from "@/components/ui/card";
import { MODULES, moduleLabel } from "@/lib/modules";
import {
  CreateEmployeeForm, EditEmployeeForm, ResetPasswordForm, ToggleActiveButton, type EmployeeRow,
} from "@/modules/users/user-forms";

export default async function UsuariosPage() {
  const me = await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("*")
    .neq("role", "client")
    .order("full_name");
  const employees = (data ?? []) as EmployeeRow[];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <SectionTabs tabs={SECTION_TABS.usuarios} activeHref="/usuarios" profile={me} />
      <div>
        <h1 className="text-2xl font-semibold">Usuários e funcionários</h1>
        <p className="text-sm text-ink-soft">
          Crie o login de cada funcionário, classifique a função e escolha quais módulos ele pode acessar.
          Quem não tem um módulo liberado não vê no menu e não entra na página.
        </p>
      </div>

      <Card className="p-6">
        <h2 className="mb-4 font-semibold">Novo funcionário</h2>
        <CreateEmployeeForm />
      </Card>

      <section className="space-y-4">
        <h2 className="font-semibold">Equipe ({employees.length})</h2>
        {employees.map((e) => {
          const funcao = e.department || e.job_title || (e.role === "admin" ? "Administrador" : "Funcionário");
          const mods = e.role === "admin"
            ? "Todos os módulos (administrador)"
            : e.allowed_modules == null
              ? "Todos os módulos"
              : e.allowed_modules.map(moduleLabel).join(", ") || "Só o Painel";
          return (
            <Card key={e.id} className="p-6">
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <h3 className="font-semibold">{e.full_name}</h3>
                <Badge tone="accent">{funcao}</Badge>
                <Badge tone={e.active ? "neutral" : "danger"}>{e.active ? "Ativo" : "Desativado"}</Badge>
                {e.id === me.id && <Badge>Você</Badge>}
                <span className="text-sm text-ink-soft">{e.email ?? "e-mail não registrado"}</span>
              </div>
              <p className="mb-4 text-sm text-ink-soft">
                <strong className="text-ink">Módulos:</strong> {mods}
                {e.allowed_modules != null && e.role !== "admin" && (
                  <> ({e.allowed_modules.length} de {MODULES.length})</>
                )}
              </p>
              <details className="space-y-4">
                <summary className="cursor-pointer text-sm font-medium text-accent-dark">
                  Editar função e módulos · senha · desativar
                </summary>
                <div className="space-y-6 pt-4">
                  <EditEmployeeForm employee={e} isSelf={e.id === me.id} />
                  <ResetPasswordForm employeeId={e.id} />
                  <ToggleActiveButton employee={e} isSelf={e.id === me.id} />
                </div>
              </details>
            </Card>
          );
        })}
        {employees.length === 0 && (
          <Card className="p-6 text-sm text-ink-soft">Nenhum funcionário cadastrado ainda.</Card>
        )}
      </section>
    </div>
  );
}
