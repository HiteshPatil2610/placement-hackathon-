"use client";

import { Fragment, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useToast } from "@/hooks/use-toast";
import { updateApplicationStage } from "@/features/applications/actions/update-application-stage";
import { revokePlacement } from "../actions/manage-placement";
import type { DrivePlacementCandidate, DrivePlacements } from "../queries/get-drive-placements";
import { PlacementConfirmDialog } from "./placement-confirm-dialog";
import { Panel } from "@/components/charts/dashboard";
import { initialsOf } from "@/components/shared/data-table";

/**
 * The Placement tab of a department drive.
 *
 *  - Ready to place: applicants waiting at the Offer stage. Placing one is
 *    selecting them, behind a confirmation that says what becomes permanent.
 *  - Placements from this drive: who was placed, when, by whom — revoked ones
 *    included, with the reason. A mistake is revoked, never edited or deleted.
 *
 * Student-facing: a placed student sees "You are placed" and cannot change it;
 * nothing on this tab is reachable by a student.
 */
export function DrivePlacementTab({ driveId, data }: { driveId: string; data: DrivePlacements }) {
  const router = useRouter();
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [placing, setPlacing] = useState<DrivePlacementCandidate | null>(null);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [reason, setReason] = useState("");

  function place() {
    if (!placing) return;
    const candidate = placing;
    startTransition(async () => {
      const result = await updateApplicationStage({
        applicationId: candidate.applicationId,
        expectedVersion: candidate.transitionVersion,
        stageId: candidate.stageId,
        status: "SELECTED",
        note: "Placed from the drive's Placement tab",
      });
      setPlacing(null);
      if (!result.success) {
        toast({ title: "Could not place the student", description: result.error, variant: "destructive" });
        return;
      }
      toast({ title: `${candidate.studentName} placed`, description: `Placement recorded at ${data.companyName}.` });
      router.refresh();
    });
  }

  function revoke(placementId: string) {
    startTransition(async () => {
      const result = await revokePlacement({ placementId, reason });
      if (!result.success) {
        toast({ title: "Could not revoke", description: result.error, variant: "destructive" });
        return;
      }
      toast({ title: "Placement revoked", description: "The record is kept, with your reason." });
      setRevoking(null);
      setReason("");
      router.refresh();
    });
  }

  const active = data.placements.filter((placement) => !placement.revokedAt).length;
  const shortDate = (value: Date | string) =>
    new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

  return (
    <div style={{ display: "grid", gap: 16, gridTemplateColumns: "minmax(0, 1fr)" }}>
      <Panel
        title="Ready to place"
        figure={String(data.candidates.length)}
        info="Placing a student selects them. Afterwards they qualify only for drives above their package threshold; their applications and history are kept."
      >
        {data.candidates.length === 0 ? (
          <div className="dt-empty">
            <strong>No one is at the Offer stage</strong>
            <span className="text-muted">Promote applicants there from the Applications tab.</span>
          </div>
        ) : (
          <div className="table-wrap dt-table-wrap">
            <table className="dt-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Stage</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {data.candidates.map((candidate) => (
                  <tr key={candidate.applicationId}>
                    <td>
                      <span className="dt-person">
                        <span className="dt-avatar" aria-hidden>
                          {initialsOf(candidate.studentName)}
                        </span>
                        <span className="dt-person-text">
                          <span className="dt-name">{candidate.studentName}</span>
                          <span className="dt-meta dt-mono">{candidate.rollNumber}</span>
                          {candidate.alreadyPlaced && (
                            <span className="dt-flags">
                              <span className="badge badge-gray">Placed elsewhere</span>
                            </span>
                          )}
                        </span>
                      </span>
                    </td>
                    <td>
                      <span className="dt-stage">{candidate.stageName}</span>
                    </td>
                    <td className="dt-actions">
                      <button type="button" className="btn btn-primary btn-sm" disabled={isPending} onClick={() => setPlacing(candidate)}>
                        Place…
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel
        title="Placements from this drive"
        figure={String(active)}
        info="A mistaken placement is revoked with a reason, never edited or deleted. Revoked records stay listed."
        tools={
          <Link href="/admin-dashboard/students" className="dash-list-action" title="Placements made outside CampusHire are recorded on the student's record">
            Record an outside offer
          </Link>
        }
      >
        {data.placements.length === 0 ? (
          <div className="dt-empty">
            <strong>No placements from this drive yet</strong>
            <span className="text-muted">They appear here once a student is placed.</span>
          </div>
        ) : (
          <div className="table-wrap dt-table-wrap">
            <table className="dt-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Role</th>
                  <th>Package</th>
                  <th>Placed on</th>
                  <th>Status</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {data.placements.map((placement) => (
                  <Fragment key={placement.id}>
                    <tr>
                      <td>
                        <span className="dt-person">
                          <span className="dt-avatar" aria-hidden>
                            {initialsOf(placement.studentName)}
                          </span>
                          <span className="dt-person-text">
                            <span className="dt-name">{placement.studentName}</span>
                            <span className="dt-meta dt-mono">{placement.rollNumber}</span>
                          </span>
                        </span>
                      </td>
                      <td>{placement.roleName}</td>
                      <td className="dt-nowrap">{placement.packageDisplay ?? <span className="text-muted">Not set</span>}</td>
                      <td className="dt-nowrap">
                        {shortDate(placement.placedAt)}
                        {placement.recordedBy && <span className="dt-meta">by {placement.recordedBy}</span>}
                      </td>
                      <td>
                        {placement.revokedAt ? (
                          <>
                            <span className="badge badge-red">Revoked</span>
                            {placement.revokeReason && <span className="dt-meta">{placement.revokeReason}</span>}
                          </>
                        ) : (
                          <span className="badge badge-green">Placed</span>
                        )}
                      </td>
                      <td className="dt-actions">
                        {!placement.revokedAt && revoking !== placement.id && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm dt-danger"
                            disabled={isPending}
                            onClick={() => {
                              setRevoking(placement.id);
                              setReason("");
                            }}
                          >
                            Revoke…
                          </button>
                        )}
                      </td>
                    </tr>
                    {revoking === placement.id && (
                      <tr className="dt-detail-row">
                        <td colSpan={6}>
                          <div className="drv-revoke">
                            <input
                              className="input"
                              value={reason}
                              maxLength={1000}
                              onChange={(e) => setReason(e.target.value)}
                              placeholder="Why is this placement being revoked? (required)"
                              aria-label="Revocation reason"
                              autoFocus
                            />
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              disabled={isPending || reason.trim().length < 5}
                              onClick={() => revoke(placement.id)}
                            >
                              {isPending ? "Revoking…" : "Confirm revoke"}
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              disabled={isPending}
                              onClick={() => {
                                setRevoking(null);
                                setReason("");
                              }}
                            >
                              Keep placement
                            </button>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <PlacementConfirmDialog
        open={placing !== null}
        onOpenChange={(next) => !next && setPlacing(null)}
        studentName={placing?.studentName ?? ""}
        companyName={data.companyName}
        roleName={data.roleName}
        packageText={data.packageDisplay}
        pending={isPending}
        onConfirm={place}
      />
    </div>
  );
}
