import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { z } from "zod";
import { useTranslation } from "react-i18next";
import { Shell } from "@/components/layout/shell";
import { Notice } from "@/components/ui/notice";
import { ApiError } from "@/api/problem";
import { Rail } from "@/components/ui/rail";
import { useCategories, useGame, useGames, type GameDetail } from "@/features/lobby/api";
import { GameCardSkeleton, GameCardTile } from "@/features/lobby/game-card";
import { GameArt } from "@/features/lobby/game-art";
import { HeartButton } from "@/features/lobby/heart-button";
import { PlayPanel } from "@/features/game/play-panel";
import { gameSlug } from "@/lib/slug";
import { useSeo } from "@/lib/seo";
import { gameAbout, gameSeo, seoCategory } from "@/features/lobby/game-seo";
import { NotFoundPage } from "@/features/not-found/not-found-page";

/** `?play=real|demo`: the mode a guest chose before signing in — it opens once they are back (P3-28). */
const searchSchema = z.object({ play: z.enum(["demo", "real"]).optional().catch(undefined) });

export const Route = createFileRoute("/games_/$id/{-$slug}")({
  validateSearch: (search) => searchSchema.parse(search),
  component: GamePage,
});

/**
 * Game detail (design: Sweet Bonanza) — art, category, name, provider, about copy, the two play modes, "Before you
 * play". A game this skin does not show (hidden, inactive, another skin's, or a made-up id) is core's NOT_FOUND (a 400
 * at the edge since owner 2026-12-05) and reads as the not-found page for a game, hot games in its place (the page's
 * own server answers it 404, for crawlers). The play modes are the
 * `PlayPanel` (P3-28): launch, the bonus prompt, and the game container the provider's fragment runs in.
 *
 * The address is `/games/{id}/{slug}` (owner 2026-10-15: the game's name in the URL, for search engines). The id is
 * the key; a missing or stale slug — an old link, a renamed game — is put right in place, keeping the search.
 */
function GamePage() {
  const { t } = useTranslation();
  const { id, slug } = Route.useParams();
  const { play } = Route.useSearch();
  const navigate = useNavigate();
  const game = useGame(id);
  const { data: categories = [] } = useCategories();
  const canonicalSlug = game.data ? gameSlug(game.data.name) : undefined;

  useEffect(() => {
    if (canonicalSlug && slug !== canonicalSlug) {
      void navigate({ to: "/games/$id/{-$slug}", params: { id, slug: canonicalSlug }, search: (prev) => prev, replace: true });
    }
  }, [canonicalSlug, slug, id, navigate]);

  const g = game.data;
  const categoryName = g ? categories.find((c) => g.categories.includes(c.code))?.name : undefined;
  const unavailable = game.error instanceof ApiError && game.error.errorCode === "NOT_FOUND";
  const kind = g ? seoCategory(categories, g.categories) : undefined;
  // An unavailable game's tags are the not-found page's own (as the server's 404 for it).
  useSeo(g ? gameSeo(t, g, kind) : null);

  const back = (
    <Link to="/games" className="inline-flex h-10 items-center gap-1 self-start rounded-cc px-2 text-[14px] font-bold text-cc-control hover:text-cc-ink">‹ {t("game.back")}</Link>
  );

  if (unavailable) return <NotFoundPage missing="game" />;

  return (
    <Shell>
      {back}
      {game.isError ? <Notice tone="error">{t("common.loadFailed")}</Notice> : null}
      {g ? (
        <section className="flex flex-col gap-5 rounded-cc-2xl border border-cc-line bg-[linear-gradient(180deg,#23103f_0%,#150726_100%)] p-4 md:flex-row md:gap-7 md:p-6">
          <div className="relative aspect-[4/3] w-full flex-none overflow-hidden rounded-cc-xl border border-cc-line md:w-[46%]">
            <GameArt name={g.name} src={g.logoUrl ?? g.thumbnailUrl} alt={t("game.artAlt", { name: g.name, provider: g.providerName })} priority />
            <HeartButton game={g} className="absolute top-3 left-3" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            <div className="flex flex-col gap-2">
              {categoryName ? <span className="text-[11px] font-extrabold tracking-[1.4px] text-cc-gold uppercase">{categoryName}</span> : null}
              <h1 className="m-0 text-[clamp(26px,5vw,34px)] font-extrabold leading-[1.1] tracking-[-0.6px] text-cc-ink">{g.name}</h1>
              <span className="text-[14px] font-semibold text-cc-lavender">{t("game.by", { provider: g.providerName })}</span>
              {g.badges.length > 0 ? (
                <span className="flex gap-2">{g.badges.map((b) => <span key={b} className="rounded-full border border-cc-line-strong px-[10px] py-[3px] text-[10.5px] font-extrabold tracking-[1.2px] text-cc-text">{t(`lobby.badge.${b}`)}</span>)}</span>
              ) : null}
            </div>
            <div className="flex flex-col gap-2">
              <h2 className="m-0 text-[15px] font-extrabold text-cc-label">{t("game.about")}</h2>
              {(g.description ? [g.description] : gameAbout(t, g, kind)).map((p, i) => <p key={i} className="m-0 text-[14px] leading-[1.55] text-pretty text-cc-text">{p}</p>)}
              {g.rtp != null || g.volatility ? (
                <dl className="m-0 flex flex-wrap gap-x-6 gap-y-1 text-[13px]">
                  {g.rtp != null ? (<div className="flex gap-2"><dt className="text-cc-lavender">{t("game.rtp")}</dt><dd className="m-0 font-bold text-cc-ink">{g.rtp}%</dd></div>) : null}
                  {g.volatility ? (<div className="flex gap-2"><dt className="text-cc-lavender">{t("game.volatility")}</dt><dd className="m-0 font-bold text-cc-ink">{g.volatility}</dd></div>) : null}
                </dl>
              ) : null}
            </div>
            <PlayPanel game={g} autoPlay={play} onAutoPlayed={() => void navigate({ to: ".", search: {}, replace: true })} />
            <div className="flex items-start gap-3 rounded-cc-lg border border-cc-line bg-white/[.02] p-4">
              <span aria-hidden className="text-cc-gold">★</span>
              <span className="flex flex-col gap-1"><span className="text-[14px] font-extrabold text-cc-ink">{t("game.beforeYouPlay")}</span><span className="text-[13px] text-cc-lavender">{t("game.beforeYouPlayBody")}</span></span>
            </div>
          </div>
        </section>
      ) : game.isPending ? (
        <div aria-hidden className="h-[420px] animate-pulse rounded-cc-2xl border border-cc-line bg-cc-surface-raised" />
      ) : null}
      {g ? <MoreFromProvider game={g} /> : null}
    </Shell>
  );
}

/**
 * The provider's most played games after this one — where a player goes next, and the links that tie every game page
 * to its neighbours for search engines (a game page is otherwise reached only from the grid and the sitemap). Ends on
 * a link to the provider's own Games view.
 */
function MoreFromProvider({ game }: { game: GameDetail }) {
  const { t } = useTranslation();
  const more = useGames({ provider: game.providerCode, sort: "popular" }, 13);
  const games = (more.data?.pages[0]?.items ?? []).filter((g) => g.id !== game.id).slice(0, 12);
  if (!more.isPending && games.length === 0) return null;
  const title = t("game.moreFrom", { provider: game.providerName });
  return (
    <Rail
      title={title}
      label={title}
      arrows="games"
      action={
        <Link to="/games" search={{ provider: game.providerCode }} className="-mr-2 flex h-11 items-center rounded-cc-md px-2 text-[14px] font-bold whitespace-nowrap text-[#cbb6e6] hover:bg-white/[.05] hover:text-cc-gold-hover min-[600px]:mr-0 min-[600px]:px-[15px]">
          {t("game.moreFromAll", { provider: game.providerName })} →
        </Link>
      }
    >
      {more.isPending ? Array.from({ length: 5 }, (_, i) => <GameCardSkeleton key={i} variant="row" />) : games.map((g) => <GameCardTile key={g.id} game={g} variant="row" />)}
    </Rail>
  );
}
