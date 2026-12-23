"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { createBrowserClient } from "@/lib/supabase/client";
import AppNav from "@/app/components/AppNav";

type HouseholdMemberLookup = {
  household_id: string;
};

type Kid = {
  id: string;
  household_id: string;
  name: string;
  stars: number | null;
  level: number | null;
};

type Reward = {
  id: string;
  household_id: string;
  title: string;
  description: string | null;
  is_mystery: boolean | null;
  cost_stars: number | null;
  is_active: boolean | null;
  created_at?: string | null;
};

type Celebration = {
  title: string;
  cost: number;
  isMystery: boolean;
};

const CONFETTI = ["🎉", "⭐", "✨", "🎊", "🌟", "💫"];

export default function KidRewardsPage() {
  const supabase = useMemo(() => createBrowserClient(), []);
  const params = useParams<{ id: string }>();
  const kidId = params.id;

  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [pageMessage, setPageMessage] = useState("");
  const [householdId, setHouseholdId] = useState<string | null>(null);
  const [kid, setKid] = useState<Kid | null>(null);
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [redeemingRewardId, setRedeemingRewardId] = useState<string | null>(null);
  const [confirmingRewardId, setConfirmingRewardId] = useState<string | null>(null);
  const [celebration, setCelebration] = useState<Celebration | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadKidRewardsPage() {
      setLoading(true);
      setPageError("");
      setPageMessage("");

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (cancelled) return;

      if (userError || !user) {
        setPageError("You are not logged in.");
        setLoading(false);
        return;
      }

      const { data: memberRow, error: memberError } = await supabase
        .from("household_members")
        .select("household_id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (cancelled) return;

      if (memberError) {
        setPageError(memberError.message);
        setLoading(false);
        return;
      }

      const typedMemberRow = memberRow as HouseholdMemberLookup | null;

      if (!typedMemberRow?.household_id) {
        setPageError("No household found for this user.");
        setLoading(false);
        return;
      }

      const hid = typedMemberRow.household_id;
      setHouseholdId(hid);

      const { data: kidRow, error: kidError } = await supabase
        .from("kids")
        .select("id, household_id, name, stars, level")
        .eq("id", kidId)
        .eq("household_id", hid)
        .single();

      if (cancelled) return;

      if (kidError || !kidRow) {
        setPageError(kidError?.message || "Kid profile not found.");
        setLoading(false);
        return;
      }

      setKid(kidRow as Kid);

      const { data: rewardRows, error: rewardsError } = await supabase
        .from("rewards")
        .select(
          "id, household_id, title, description, is_mystery, cost_stars, is_active, created_at"
        )
        .eq("household_id", hid)
        .eq("is_active", true)
        .order("created_at", { ascending: false });

      if (cancelled) return;

      if (rewardsError) {
        setPageError(rewardsError.message);
        setLoading(false);
        return;
      }

      setRewards((rewardRows as Reward[]) || []);
      setLoading(false);
    }

    if (kidId) {
      loadKidRewardsPage();
    }

    return () => {
      cancelled = true;
    };
  }, [kidId, supabase]);

    useEffect(() => {
    if (!celebration) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setCelebration(null);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [celebration]);

  function startRewardConfirmation(reward: Reward) {
    if (!kid) return;

    const rewardCost = reward.cost_stars ?? 0;
    const currentStars = kid.stars ?? 0;

    setPageError("");
    setPageMessage("");

    if (currentStars < rewardCost) {
      setPageError("Not enough stars for this reward yet.");
      return;
    }

    setConfirmingRewardId(reward.id);
  }

  function cancelRewardConfirmation() {
    setConfirmingRewardId(null);
    setPageError("");
  }

  async function handleRedeemReward(reward: Reward) {
    setPageError("");
    setPageMessage("");

    if (!kid || !householdId) {
      setPageError("Kid profile not loaded yet.");
      return;
    }

    const rewardCost = reward.cost_stars ?? 0;
    const currentStars = kid.stars ?? 0;

    if (currentStars < rewardCost) {
      setConfirmingRewardId(null);
      setPageError("Not enough stars for this reward yet.");
      return;
    }

    setRedeemingRewardId(reward.id);

    const updatedStars = currentStars - rewardCost;

    const { data: updatedKid, error: updateError } = await supabase
      .from("kids")
      .update({ stars: updatedStars } as never)
      .eq("id", kid.id)
      .eq("household_id", householdId)
      .select("id, household_id, name, stars, level")
      .single();

    setRedeemingRewardId(null);

    if (updateError || !updatedKid) {
      setPageError(updateError?.message || "Unable to redeem this reward.");
      return;
    }

    setKid(updatedKid as Kid);
    setConfirmingRewardId(null);

        const { error: redemptionError } = await supabase
      .from("reward_redemptions")
      .insert({
        household_id: householdId,
        reward_id: reward.id,
        kid_id: kid.id,
        stars_spent: rewardCost,
        redeemed_at: new Date().toISOString(),
      } as never);

    if (redemptionError) {
      console.error("Unable to record redemption:", redemptionError);
    }

    setCelebration({
      title: reward.title,
      cost: rewardCost,
      isMystery: Boolean(reward.is_mystery),
    });
  }

  const currentStars = kid?.stars ?? 0;

  if (loading) {
    return (
      <main className="min-h-screen bg-[var(--background)] px-4 py-5 text-[var(--foreground)] sm:px-6 sm:py-8">
        <div className="mx-auto max-w-5xl">
          <section className="rounded-[2rem] border border-[var(--border-soft)] bg-[var(--surface)] p-8 shadow-[0_20px_60px_rgba(33,53,85,0.12)]">
            <p className="text-sm text-[var(--muted)]">Loading rewards...</p>
          </section>
        </div>
      </main>
    );
  }

  if (!kid) {
    return (
        <>
          <AppNav />
      <main className="min-h-screen bg-[var(--background)] px-4 py-5 text-[var(--foreground)] sm:px-6 sm:py-8">
        <div className="mx-auto max-w-5xl">
          <section className="rounded-[2rem] border border-[var(--danger-border)] bg-white p-8 shadow-[0_20px_60px_rgba(33,53,85,0.12)]">
            <p className="text-sm text-[var(--danger-text)]">
              {pageError || "Kid not found."}
            </p>
            {pageError === "You are not logged in." && (
              <div className="mt-5">
                <Link
                  href="/login"
                  className="inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--border-strong)] bg-white px-4 py-2 text-sm font-medium text-[var(--foreground)] shadow-sm transition-transform duration-200 hover:-translate-y-0.5 hover:bg-white active:translate-y-0"
                >
                  Log in to your household
                </Link>
              </div>
            )}
          </section>
        </div>
      </main>
      </>
    );
  }

  return (
        <>
          <AppNav />
    <main className="min-h-screen bg-[var(--background)] px-4 py-5 text-[var(--foreground)] sm:px-6 sm:py-8">
      <div className="mx-auto max-w-5xl">
        <section className="relative overflow-hidden rounded-[2rem] border border-[var(--border-soft)] bg-[var(--surface)] shadow-[0_20px_60px_rgba(33,53,85,0.12)]">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(255,255,255,0.96),_rgba(255,255,255,0.55)_35%,_transparent_72%)]" />
          <div className="pointer-events-none absolute -right-14 top-0 h-36 w-36 rounded-full bg-[var(--blob-yellow)] blur-3xl" />
          <div className="pointer-events-none absolute bottom-0 left-10 h-28 w-28 rounded-full bg-[var(--blob-pink)] blur-3xl" />

          <div className="relative p-5 sm:p-8 md:p-10">
            <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--muted-strong)]">
                  Reward shop
                </p>
                <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[var(--foreground)] sm:text-4xl">
                  {kid.name}&rsquo;s rewards
                </h1>
                <p className="mt-3 text-sm leading-6 text-[var(--muted)] sm:text-base">
                  Spend stars on fun rewards, surprises, and special treats waiting to be unlocked.
                </p>

                <div className="mt-5 flex flex-wrap gap-2">
                  <Link
                    href={`/kids/${kid.id}`}
                    className="inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--border-strong)] bg-white/85 px-4 py-2 text-sm font-medium text-[var(--foreground)] shadow-sm backdrop-blur transition-transform duration-200 hover:-translate-y-0.5 hover:bg-white active:translate-y-0"
                  >
                    Back to profile
                  </Link>

                  <Link
                    href={`/kids/${kid.id}/chores`}
                    className="inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--border-strong)] bg-white/85 px-4 py-2 text-sm font-medium text-[var(--foreground)] shadow-sm backdrop-blur transition-transform duration-200 hover:-translate-y-0.5 hover:bg-white active:translate-y-0"
                  >
                    View chores
                  </Link>
                </div>
              </div>

              <div className="min-w-[220px] rounded-[1.75rem] border border-[var(--star-border)] bg-[linear-gradient(135deg,_#fff7d6_0%,_#ffe7b8_100%)] p-5 shadow-[0_14px_30px_rgba(138,90,0,0.12)]">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--star-text)]">
                  Star balance
                </p>
                <div className="mt-3 flex items-end gap-2">
                  <span className="text-4xl font-semibold tracking-tight text-[var(--foreground)]">
                    {kid.stars ?? 0}
                  </span>
                  <span className="pb-1 text-sm font-medium text-[var(--star-text)]">
                    stars
                  </span>
                </div>
                <p className="mt-2 text-sm text-[var(--foreground-soft)]">
                  Level {kid.level ?? 1} helper
                </p>
              </div>
            </div>

            {(pageMessage || pageError) && (
              <div className="mt-6 space-y-3">
                {pageMessage && (
                  <div className="rounded-2xl border border-[var(--success-border)] bg-[var(--success-soft)] px-4 py-3 text-sm text-[var(--success-text)]">
                    {pageMessage}
                  </div>
                )}

                {pageError && (
                  <div className="rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger-text)]">
                    {pageError}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        <section className="mt-10">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
                Available rewards
              </h2>
            </div>
          </div>

          {rewards.length === 0 ? (
            <div className="mt-4 rounded-[1.75rem] border border-dashed border-[var(--border-strong)] bg-[var(--panel-soft)] p-8">
              <p className="text-sm text-[var(--muted)]">
                No rewards are available right now.
              </p>
            </div>
          ) : (
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {rewards.map((reward) => {
                const rewardCost = reward.cost_stars ?? 0;
                const canRedeem = currentStars >= rewardCost;
                const starsNeeded = Math.max(rewardCost - currentStars, 0);
                const isConfirming = confirmingRewardId === reward.id;
                const isRedeeming = redeemingRewardId === reward.id;

                return (
                  <article
                    key={reward.id}
                    className={`rounded-[1.75rem] border p-5 shadow-sm transition-transform duration-200 ${
                      canRedeem
                        ? "border-[var(--star-border)] bg-[linear-gradient(180deg,_#fffdfa_0%,_#fff7ea_100%)] hover:-translate-y-1"
                        : "border-[var(--border-soft)] bg-white/80"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-semibold text-[var(--foreground)]">
                            {reward.is_mystery ? "??? Mystery reward" : reward.title}
                          </h3>

                          <span className="inline-flex rounded-full border border-[var(--star-border)] bg-[var(--star-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--star-text)]">
                            {rewardCost} {rewardCost === 1 ? "star" : "stars"}
                          </span>

                          {reward.is_mystery ? (
                            <span className="inline-flex rounded-full border border-[var(--border-strong)] bg-[rgba(164,140,255,0.10)] px-2.5 py-1 text-xs font-semibold text-[var(--foreground-soft)]">
                              Mystery
                            </span>
                          ) : null}
                        </div>

                        <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
                          {reward.is_mystery
                            ? "A surprise reward is waiting. Spend the stars to find out what it is."
                            : reward.description || "A fun reward to unlock."}
                        </p>
                      </div>
                    </div>

                    <div className="mt-5">
                      {canRedeem ? (
                        <div className="mb-3 rounded-2xl border border-[var(--success-border)] bg-[var(--success-soft)] px-3 py-2 text-xs font-medium text-[var(--success-text)]">
                          Ready to redeem now.
                        </div>
                      ) : (
                        <div className="mb-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--panel-soft)] px-3 py-2 text-xs font-medium text-[var(--muted)]">
                          {starsNeeded} more {starsNeeded === 1 ? "star" : "stars"} needed.
                        </div>
                      )}

                      {isConfirming ? (
                        <div className="rounded-[1.25rem] border border-[var(--star-border)] bg-[var(--star-soft)] p-4">
                          <p className="text-sm font-semibold text-[var(--foreground)]">
                            Are you sure?
                          </p>
                          <p className="mt-1 text-sm leading-6 text-[var(--foreground-soft)]">
                            This will use {rewardCost}{" "}
                            {rewardCost === 1 ? "star" : "stars"} right away.
                          </p>

                          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                            <button
                              type="button"
                              onClick={() => handleRedeemReward(reward)}
                              disabled={isRedeeming}
                              className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_10px_22px_rgba(15,118,110,0.20)] transition-all hover:-translate-y-0.5 hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              {isRedeeming
                                ? "Redeeming..."
                                : `Yes, redeem for ${rewardCost} ${
                                    rewardCost === 1 ? "star" : "stars"
                                  }`}
                            </button>

                            <button
                              type="button"
                              onClick={cancelRewardConfirmation}
                              disabled={isRedeeming}
                              className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full border border-[var(--border-strong)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--foreground)] transition-colors hover:bg-[var(--panel-soft)] disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              Not yet
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startRewardConfirmation(reward)}
                          disabled={!canRedeem || redeemingRewardId !== null}
                          className={`inline-flex min-h-11 w-full items-center justify-center rounded-full px-4 py-2.5 text-sm font-semibold transition-all duration-200 ${
                            canRedeem
                              ? "bg-[var(--accent)] text-white shadow-[0_12px_24px_rgba(15,118,110,0.22)] hover:-translate-y-0.5 hover:bg-[var(--accent-hover)] active:translate-y-0"
                              : "cursor-not-allowed border border-[var(--border-soft)] bg-[var(--panel-muted)] text-[var(--muted)]"
                          }`}
                        >
                          {canRedeem ? "Redeem reward" : "Not enough stars yet"}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
            {celebration && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Reward redeemed"
          onClick={() => setCelebration(null)}
        >
          <style>{`
            @keyframes mh-fall {
              0% { transform: translateY(-12vh) rotate(0deg); opacity: 1; }
              100% { transform: translateY(112vh) rotate(360deg); opacity: 0.9; }
            }
            @keyframes mh-pop {
              0% { transform: scale(0.7); opacity: 0; }
              60% { transform: scale(1.06); opacity: 1; }
              100% { transform: scale(1); opacity: 1; }
            }
            @media (prefers-reduced-motion: reduce) {
              .mh-confetti, .mh-pop { animation: none !important; }
              .mh-confetti { display: none; }
            }
          `}</style>

          <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
            {Array.from({ length: 28 }).map((_, index) => (
              <span
                key={index}
                className="mh-confetti absolute top-0 text-2xl"
                style={{
                  left: `${(index * 37) % 100}%`,
                  animation: `mh-fall ${2.4 + (index % 5) * 0.45}s linear ${
                    (index % 8) * 0.18
                  }s 1 both`,
                }}
              >
                {CONFETTI[index % CONFETTI.length]}
              </span>
            ))}
          </div>

          <div
            className="mh-pop relative w-full max-w-md rounded-[2rem] border border-[var(--star-border)] bg-[linear-gradient(135deg,_#fff7d6_0%,_#ffe7b8_100%)] p-8 text-center shadow-[0_30px_80px_rgba(0,0,0,0.3)]"
            style={{ animation: "mh-pop 0.45s ease-out both" }}
            onClick={(event) => event.stopPropagation()}
          >
            <p className="text-6xl" aria-hidden="true">
              🎁
            </p>

            <h2 className="mt-4 text-3xl font-semibold tracking-tight text-[var(--foreground)]">
              Woohoo, {kid.name}!
            </h2>

            <p className="mt-3 text-sm uppercase tracking-[0.18em] text-[var(--star-text)]">
              {celebration.isMystery ? "Your mystery reward is" : "You unlocked"}
            </p>

            <p className="mt-2 text-2xl font-semibold text-[var(--foreground)]">
              {celebration.title}
            </p>

            <p className="mt-4 text-sm text-[var(--foreground-soft)]">
              You spent {celebration.cost}{" "}
              {celebration.cost === 1 ? "star" : "stars"}. You have{" "}
              {kid.stars ?? 0} {(kid.stars ?? 0) === 1 ? "star" : "stars"} left.
            </p>

            <button
              type="button"
              onClick={() => setCelebration(null)}
              autoFocus
              className="mt-6 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[var(--accent)] px-6 py-3 text-base font-semibold text-white shadow-[0_12px_24px_rgba(15,118,110,0.25)] transition-transform hover:-translate-y-0.5 active:translate-y-0"
            >
              Yay! 🎉
            </button>
          </div>
        </div>
      )}
    </main>
    </>
  );
}