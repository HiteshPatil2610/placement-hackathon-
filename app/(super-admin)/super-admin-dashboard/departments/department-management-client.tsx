"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useToast } from "@/hooks/use-toast";
import { createDepartment } from "@/features/departments/actions/create-department";
import { updateDepartment } from "@/features/departments/actions/update-department";
import { toggleDepartmentStatus } from "@/features/departments/actions/toggle-department-status";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import StatusBadge from "@/components/ui/status-badge";
import { DataTableFooter } from "@/components/shared/data-table";
import type { Department } from "@prisma/client";

interface DepartmentWithCounts extends Department {
  adminCount: number;
  studentCount: number;
  driveCount: number;
}

interface Props {
  departments: DepartmentWithCounts[];
  page: number;
  pageSize: number;
  totalCount: number;
  includeInactive: boolean;
}

export function DepartmentManagementClient({ departments, page, pageSize, totalCount, includeInactive }: Props) {
  const router = useRouter();
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();
  
  // Create dialog state
  const [createOpen, setCreateOpen] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createCode, setCreateCode] = useState("");
  
  // Edit dialog state
  const [editOpen, setEditOpen] = useState(false);
  const [editDept, setEditDept] = useState<DepartmentWithCounts | null>(null);
  const [editName, setEditName] = useState("");
  const [editCode, setEditCode] = useState("");

  function handleToggleInactive() {
    const url = new URL(window.location.href);
    if (includeInactive) {
      url.searchParams.delete('includeInactive');
    } else {
      url.searchParams.set('includeInactive', 'true');
    }
    url.searchParams.delete('page'); // Reset to page 1
    router.push(url.pathname + url.search);
  }

  async function handleCreate() {
    if (!createName.trim() || !createCode.trim()) {
      toast({ title: "Error", description: "Please fill in all fields", variant: "destructive" });
      return;
    }

    startTransition(async () => {
      const result = await createDepartment({
        name: createName.trim(),
        code: createCode.trim().toUpperCase(),
        isActive: true,
      });

      if (result.success) {
        toast({ title: "Success", description: `${result.data.name} department created` });
        setCreateOpen(false);
        setCreateName("");
        setCreateCode("");
        router.refresh();
      } else {
        toast({ title: "Error", description: result.error, variant: "destructive" });
      }
    });
  }

  function openEditDialog(dept: DepartmentWithCounts) {
    setEditDept(dept);
    setEditName(dept.name);
    setEditCode(dept.code);
    setEditOpen(true);
  }

  async function handleEdit() {
    if (!editDept || !editName.trim() || !editCode.trim()) {
      toast({ title: "Error", description: "Please fill in all fields", variant: "destructive" });
      return;
    }

    startTransition(async () => {
      const result = await updateDepartment({
        id: editDept.id,
        name: editName.trim(),
        code: editCode.trim().toUpperCase(),
      });

      if (result.success) {
        toast({ title: "Success", description: "Department updated" });
        setEditOpen(false);
        setEditDept(null);
        router.refresh();
      } else {
        toast({ title: "Error", description: result.error, variant: "destructive" });
      }
    });
  }

  /** Awaited by the confirmation, which stays open (pending) until it settles. */
  async function handleToggleStatus(dept: DepartmentWithCounts) {
    try {
      const result = await toggleDepartmentStatus({
        id: dept.id,
        isActive: !dept.isActive,
      });

      if (result.success) {
        const action = result.data.isActive ? "activated" : "deactivated";
        toast({ title: "Success", description: `Department ${action}` });
        router.refresh();
      } else {
        toast({ title: "Error", description: result.error, variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "The department could not be updated. Try again.", variant: "destructive" });
    }
  }

  return (
    <>
      <section className="card dt-card">
        <div className="dt-toolbar">
          {/* Active only, or every department including deactivated ones. */}
          <span className="dt-segment" role="group" aria-label="Which departments">
            <button
              type="button"
              className={!includeInactive ? 'is-active' : undefined}
              aria-pressed={!includeInactive}
              onClick={() => includeInactive && handleToggleInactive()}
            >
              Active
            </button>
            <button
              type="button"
              className={includeInactive ? 'is-active' : undefined}
              aria-pressed={includeInactive}
              onClick={() => !includeInactive && handleToggleInactive()}
            >
              All, with inactive
            </button>
          </span>

          <span className="dt-toolbar-end">
            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
              <DialogTrigger asChild>
                <button type="button" className="btn btn-primary btn-sm">+ Add department</button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create Department</DialogTitle>
                </DialogHeader>
                <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div>
                    <label className="form-label" htmlFor="create-dept-name">Department Name</label>
                    <input
                      id="create-dept-name"
                      type="text"
                      className="input"
                      required
                      placeholder="e.g., Computer Science"
                      value={createName}
                      onChange={(e) => setCreateName(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="form-label" htmlFor="create-dept-code">Department Code</label>
                    <input
                      id="create-dept-code"
                      type="text"
                      className="input"
                      required
                      aria-describedby="create-dept-code-hint"
                      placeholder="e.g., CSE"
                      value={createCode}
                      onChange={(e) => setCreateCode(e.target.value.toUpperCase())}
                      style={{ fontFamily: 'monospace' }}
                      maxLength={10}
                    />
                    <div id="create-dept-code-hint" className="field-hint">
                      2-10 uppercase letters/numbers only
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => setCreateOpen(false)}
                      disabled={isPending}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={handleCreate}
                      disabled={isPending}
                    >
                      {isPending ? 'Creating...' : 'Create Department'}
                    </button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </span>
        </div>

        {departments.length === 0 ? (
          <div className="dt-empty">
            <strong>No departments yet</strong>
            <span className="text-muted">Add the first department to start inviting its admin.</span>
          </div>
        ) : (
          <div className="table-wrap dt-table-wrap">
            <table className="dt-table">
              <thead>
                <tr>
                  <th>Department</th>
                  <th className="is-num">Students</th>
                  <th className="is-num">Admins</th>
                  <th className="is-num">Drives</th>
                  {includeInactive && <th>Status</th>}
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {departments.map((dept) => (
                  <tr key={dept.id} className={dept.isActive ? undefined : 'is-revoked'}>
                    <td>
                      <span className="dt-person">
                        <span className="dt-avatar dt-avatar-square" aria-hidden>
                          {dept.code.slice(0, 4)}
                        </span>
                        <span className="dt-person-text">
                          <Link href={`/super-admin-dashboard/departments/${dept.id}`} className="dt-name dt-name-link">
                            {dept.name}
                          </Link>
                          <span className="dt-meta dt-mono">{dept.code}</span>
                        </span>
                      </span>
                    </td>
                    <td className="is-num">{dept.studentCount}</td>
                    <td className="is-num">
                      {/* No admin means nobody runs the department's drives. */}
                      {dept.adminCount === 0 ? <span className="dt-warn">none</span> : dept.adminCount}
                    </td>
                    <td className="is-num">{dept.driveCount}</td>
                    {includeInactive && (
                      <td>
                        {dept.isActive ? (
                          <StatusBadge variant="teal">Active</StatusBadge>
                        ) : (
                          <StatusBadge variant="red">Inactive</StatusBadge>
                        )}
                      </td>
                    )}
                    <td className="dt-actions">
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => openEditDialog(dept)}>
                        Edit
                      </button>
                      <AlertDialog>
                        <AlertDialogTrigger>
                          <button
                            type="button"
                            className={`btn btn-ghost btn-sm${dept.isActive ? ' dt-danger' : ''}`}
                            disabled={isPending}
                            aria-label={`${dept.isActive ? 'Deactivate' : 'Activate'} ${dept.name}`}
                          >
                            {dept.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>
                              {dept.isActive ? 'Deactivate' : 'Activate'} Department?
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                              {dept.isActive ? (
                                <>
                                  Deactivating this department will prevent its admins from accessing
                                  their dashboard until it is reactivated. Students and drives will
                                  remain in the system.
                                </>
                              ) : (
                                <>Reactivate {dept.name} department?</>
                              )}
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => handleToggleStatus(dept)}
                              pendingLabel={dept.isActive ? 'Deactivating…' : 'Activating…'}
                            >
                              {dept.isActive ? 'Deactivate' : 'Activate'}
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <DataTableFooter
          page={page}
          pageSize={pageSize}
          totalCount={totalCount}
          noun="departments"
          onPageChange={(newPage) => {
            const url = new URL(window.location.href);
            if (newPage === 1) url.searchParams.delete('page');
            else url.searchParams.set('page', newPage.toString());
            router.push(url.pathname + url.search);
          }}
        />
      </section>

      {/* Edit Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Department</DialogTitle>
          </DialogHeader>
          <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label className="form-label" htmlFor="edit-dept-name">Department Name</label>
              <input
                id="edit-dept-name"
                type="text"
                className="input"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
              />
            </div>
            <div>
              <label className="form-label" htmlFor="edit-dept-code">Department Code</label>
              <input
                id="edit-dept-code"
                type="text"
                className="input"
                required
                value={editCode}
                onChange={(e) => setEditCode(e.target.value.toUpperCase())}
                style={{ fontFamily: 'monospace' }}
                maxLength={10}
              />
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setEditOpen(false)}
                disabled={isPending}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleEdit}
                disabled={isPending}
              >
                {isPending ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
