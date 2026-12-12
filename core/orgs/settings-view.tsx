import { Suspense } from "react";
import { createClient } from "@/core/supabase/server";
import { requireOrg } from "@/core/auth/session";
import { revokeInvite } from "@/core/orgs/actions";
import { Badge } from "@/core/ui/badge";
import { Button } from "@/core/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/core/ui/card";
import { Skeleton } from "@/core/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/core/ui/table";
import { InviteForm, OrgNameForm, CopyInviteLink } from "@/core/orgs/settings-forms";

async function SettingsContent() {
  const { user, org } = await requireOrg();
  const supabase = await createClient();
  const canManage = org.role === "owner" || org.role === "admin";

  const [{ data: members }, { data: invites }] = await Promise.all([
    supabase.from("memberships").select("user_id, role, created_at").eq("org_id", org.id).order("created_at"),
    canManage
      ? supabase
          .from("invites")
          .select("id, email, role, token, expires_at")
          .eq("org_id", org.id)
          .is("accepted_at", null)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] as { id: string; email: string; role: string; token: string; expires_at: string }[] }),
  ]);

  const ids = (members ?? []).map((m) => m.user_id);
  const { data: profiles } = ids.length
    ? await supabase.from("profiles").select("id, full_name").in("id", ids)
    : { data: [] as { id: string; full_name: string | null }[] };
  const nameOf = new Map((profiles ?? []).map((p) => [p.id, p.full_name]));

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Organization</CardTitle>
          <CardDescription>The name your team sees across the workspace.</CardDescription>
        </CardHeader>
        <CardContent>
          <OrgNameForm name={org.name} disabled={!canManage} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Members</CardTitle>
          <CardDescription>People with access to {org.name}.</CardDescription>
        </CardHeader>
        <CardContent className="px-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">Name</TableHead>
                <TableHead>Role</TableHead>
                <TableHead className="pr-5 text-right">Joined</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(members ?? []).map((m) => (
                <TableRow key={m.user_id}>
                  <TableCell className="pl-5 font-medium">
                    {nameOf.get(m.user_id) ?? "Unnamed member"}
                    {m.user_id === user.id && <span className="ml-2 text-xs text-muted-foreground">(you)</span>}
                  </TableCell>
                  <TableCell>
                    <Badge variant={m.role === "owner" ? "default" : "secondary"} className="capitalize">
                      {m.role}
                    </Badge>
                  </TableCell>
                  <TableCell className="pr-5 text-right text-muted-foreground">
                    {new Date(m.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {canManage && (
        <Card>
          <CardHeader>
            <CardTitle>Invite teammates</CardTitle>
            <CardDescription>Create an invite link and send it to them. Links expire after 7 days.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6">
            <InviteForm />
            {(invites ?? []).length > 0 && (
              <div className="grid gap-2">
                <p className="text-sm font-medium">Open invites</p>
                <ul className="divide-y rounded-lg border">
                  {(invites ?? []).map((i) => (
                    <li key={i.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5 text-sm">
                      <span className="font-medium">{i.email}</span>
                      <Badge variant="secondary" className="capitalize">{i.role}</Badge>
                      <span className="text-xs text-muted-foreground">
                        expires {new Date(i.expires_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                      </span>
                      <div className="ml-auto flex items-center gap-1">
                        <CopyInviteLink token={i.token} />
                        <form action={revokeInvite}>
                          <input type="hidden" name="invite_id" value={i.id} />
                          <Button type="submit" variant="ghost" size="sm" className="text-destructive">
                            Revoke
                          </Button>
                        </form>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </>
  );
}

/** Organization settings: name, members and invites. */
export function SettingsView() {
  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">Manage your organization and team.</p>
      </div>
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
        <SettingsContent />
      </Suspense>
    </div>
  );
}
