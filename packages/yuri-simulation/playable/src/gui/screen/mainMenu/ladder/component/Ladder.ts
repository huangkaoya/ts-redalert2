import classNames from "classnames";
import React from "react";
import { List, ListItem } from "../../../../component/List";
import { Option, type OptionProps } from "../../../../component/Option";
import { Select, type SelectProps } from "../../../../component/Select";
import type { ServerRegion } from "../../../../../network/ServerRegions";
import type { LadderHead } from "../../../../../network/ladder/LadderHead";
import type { PlayerLadderRung } from "../../../../../network/ladder/PlayerLadderRung";
import { WLadderService } from "../../../../../network/ladder/WLadderService";
import { LadderType } from "../../../../../network/ladder/wladderConfig";
import { formatDisplayNickname } from "../../../../../util/nicknameCodec";
import { RankIndicator } from "../../lobby/component/RankIndicator";
import type { LadderViewProps } from "../LadderTypes";

type LadderTableProps = Pick<
  LadderViewProps,
  | "highlightPlayer"
  | "hasPrevPage"
  | "hasNextPage"
  | "disabled"
  | "strings"
  | "onFirstPageClick"
  | "onPrevPageClick"
  | "onNextPageClick"
  | "onLastPageClick"
> & {
  players: PlayerLadderRung[];
  ladderType: LadderType | undefined;
  region: ServerRegion;
  season: string;
  showPoints: boolean;
  showMmr: boolean;
};

const R = React;
const P = { default: classNames };
const m = { RankIndicator };
const B = { List, ListItem };
const f = { WLadderService };
const StringSelect = Select as React.ComponentType<SelectProps<string>>;
const StringOption = Option as React.ComponentType<OptionProps<string>>;
const N = new Map<LadderType, string>([
  [LadderType.Solo1v1, "gui:laddertype1v1"],
  [LadderType.Random2v2, "gui:laddertype2v2random"],
]);

function L(e: string, t: StringLookup): string {
  return e === f.WLadderService.CURRENT_SEASON
    ? t.get("GUI:LadderCurrent")
    : e === f.WLadderService.PREV_SEASON
      ? t.get("GUI:LadderPrev")
      : t.get("GUI:LadderSeason", e);
}
function D(e: string): string {
  return new Date(e).toLocaleDateString(void 0, {
    dateStyle: "medium",
  });
}
function F(e: string): string {
  return new Date(e).toLocaleTimeString(void 0, {
    timeStyle: "short",
  });
}
const __export_Ladder = ({
  players: e,
  highlightPlayer: t,
  hasPrevPage: i,
  hasNextPage: r,
  seasons: s,
  selectedSeason: a,
  seasonDetails: n,
  ladders: o,
  selectedLadder: l,
  serverRegion: c,
  disabled: h,
  strings: u,
  onFirstPageClick: d,
  onPrevPageClick: g,
  onNextPageClick: p,
  onLastPageClick: m,
  onPlayerSearch: f,
  onSeasonSelect: y,
  onLadderSelect: T,
  onLadderTypeSelect: v,
}: LadderViewProps): React.ReactElement => {
  if (!e)
    return R.createElement(
      "div",
      {
        className: "ladder",
      },
      u.get("GUI:LoadingEx"),
    );
  const b = R.useRef<HTMLInputElement | null>(null),
    [S, w] = R.useState(!l);
  R.useEffect(() => {
    w(!l);
  }, [l]);
  const E = (e: LadderHead): string => e.type + "_" + e.id;
  var C = e.some((e) => void 0 !== e.mmr),
    x = e.some((e) => void 0 !== e.points);
  let O = l?.type,
    A = [...new Set(n?.ladders.map((e) => e.type) ?? (O ? [O] : void 0))];
  var M = n?.totalRankedPlayers.find((e) => e.ladderType === O)?.value;
  return R.createElement(
    "div",
    {
      className: "ladder",
    },
    R.createElement(
      "div",
      {
        className: P.default("toolbar", {
          "no-season-select": !s || s.length < 2,
        }),
      },
      void 0 !== s &&
        0 < s.length &&
        R.createElement(
          StringSelect,
          {
            disabled: h,
            initialValue: a ?? s[0],
            onSelect: y,
            className: "season-select",
          },
          s.map((e) =>
            R.createElement(StringOption, {
              key: e,
              label: L(e, u),
              value: e,
            }),
          ),
        ),
      !S &&
        R.createElement(
          R.Fragment,
          null,
          void 0 !== o &&
            0 < o.length &&
            R.createElement(
              StringSelect,
              {
                disabled: h,
                initialValue: E(l ?? o[0]),
                onSelect: (e) => {
                  let { type: t, id: i } = ((e) => {
                    var [t, i] = e.split("_");
                    return {
                      type: t,
                      id: Number(i),
                    };
                  })(e);
                  var r = o?.find((e) => e.id === i && e.type === t);
                  r && T(r);
                },
                className: "ladder-select",
              },
              o.map((e) =>
                R.createElement(StringOption, {
                  key: e.type + "_" + e.id,
                  label:
                    e.name +
                    (e.divisionName
                      ? ", " + u.get("GUI:LadderDivision", e.divisionName)
                      : ""),
                  value: E(e),
                }),
              ),
              M
                ? R.createElement(StringOption, {
                    label: u.get("GUI:LadderRankedPlayers", M),
                    disabled: !0,
                    value: "",
                  })
                : void 0,
            ),
          R.createElement<
            React.FormHTMLAttributes<HTMLFormElement>,
            HTMLFormElement
          >(
            "form",
            {
              className: "player-search",
              onSubmit: (e: React.FormEvent<HTMLFormElement>) => {
                (e.preventDefault(),
                  b.current?.value &&
                    (f(b.current.value), (b.current.value = "")));
              },
            },
            R.createElement("input", {
              className: "player",
              type: "text",
              disabled: h,
              ref: b,
              placeholder: u.get("GUI:Player"),
            }),
            R.createElement(
              "button",
              {
                type: "submit",
                disabled: h,
              },
              u.get("GUI:Search"),
            ),
          ),
        ),
    ),
    R.createElement(
      "div",
      {
        className: "ladder-content",
      },
      R.createElement(
        B.List,
        {
          className: "ladder-types",
        },
        R.createElement(
          B.ListItem,
          {
            selected: S,
            disabled: h,
            onClick: () => w(!0),
          },
          u.get("gui:ladderseasoninfo"),
        ),
        A.map((e) =>
          R.createElement(
            B.ListItem,
            {
              key: e,
              selected: !S && O === e,
              disabled: h,
              onClick: () => {
                (w(!1), v(e));
              },
            },
            u.get(N.get(e) ?? e),
          ),
        ),
      ),
      S && n
        ? R.createElement(
            "div",
            {
              className: "season-info",
            },
            R.createElement(
              "header",
              null,
              R.createElement("h2", null, L(n.name, u)),
              void 0 !== n.startTime &&
                void 0 !== n.endTime &&
                R.createElement(
                  "p",
                  null,
                  D(n.startTime) + " - " + D(n.endTime),
                ),
            ),
            void 0 !== n.topTierStartTime &&
              R.createElement(
                "div",
                {
                  className: "item",
                },
                R.createElement(
                  "span",
                  {
                    className: "label",
                  },
                  u.get("gui:laddertoptierstart"),
                ),
                R.createElement(
                  "span",
                  {
                    className: "label",
                  },
                  D(n.topTierStartTime),
                ),
              ),
            void 0 !== n.nextTopTierDemoteTime &&
              R.createElement(
                "div",
                {
                  className: "item",
                },
                R.createElement(
                  "span",
                  {
                    className: "label",
                  },
                  u.get("gui:laddertoptierdemotions"),
                ),
                R.createElement(
                  "span",
                  {
                    className: "label",
                  },
                  F(n.nextTopTierDemoteTime),
                ),
              ),
            void 0 !== n.nextTopTierPromoteTime &&
              R.createElement(
                "div",
                {
                  className: "item",
                },
                R.createElement(
                  "span",
                  {
                    className: "label",
                  },
                  u.get("gui:laddertoptierpromotions"),
                ),
                R.createElement(
                  "span",
                  {
                    className: "label",
                  },
                  F(n.nextTopTierPromoteTime),
                ),
              ),
            void 0 !== n.lockTime &&
              R.createElement(
                "div",
                {
                  className: "item",
                },
                R.createElement(
                  "span",
                  {
                    className: "label",
                  },
                  u.get("gui:ladderseasonlock"),
                ),
                R.createElement(
                  "span",
                  {
                    className: "value",
                  },
                  D(n.lockTime),
                ),
              ),
          )
        : R.createElement(j, {
            players: e,
            highlightPlayer: t,
            ladderType: l?.type ?? o?.[0].type,
            region: c,
            season: a,
            showPoints: x,
            showMmr: C,
            strings: u,
            hasPrevPage: i,
            hasNextPage: r,
            disabled: h,
            onFirstPageClick: d,
            onPrevPageClick: g,
            onNextPageClick: p,
            onLastPageClick: m,
          }),
    ),
  );
};
const j = ({
  players: e,
  highlightPlayer: t,
  ladderType: a,
  region: n,
  season: o,
  showPoints: i,
  showMmr: r,
  strings: l,
  hasPrevPage: s,
  hasNextPage: c,
  disabled: h,
  onFirstPageClick: u,
  onPrevPageClick: d,
  onNextPageClick: g,
  onLastPageClick: p,
}: LadderTableProps): React.ReactElement =>
  R.createElement(
    "div",
    {
      className: "ladder-table",
    },
    R.createElement(
      "table",
      null,
      R.createElement(
        "thead",
        null,
        R.createElement(
          "tr",
          null,
          R.createElement(
            "th",
            {
              className: "player-rank",
            },
            "#",
          ),
          R.createElement(
            "th",
            {
              className: "player-rank-icon",
            },
            l.get("GUI:Rank"),
          ),
          R.createElement(
            "th",
            {
              className: "player-name",
            },
            l.get("GUI:Name"),
          ),
          i &&
            R.createElement(
              "th",
              {
                className: "player-points",
              },
              l.get("GUI:Points"),
            ),
          r &&
            R.createElement(
              "th",
              {
                className: "player-mmr",
              },
              l.get("GUI:MMR"),
            ),
          R.createElement(
            "th",
            {
              className: "player-wins",
            },
            l.get("GUI:NumberWins"),
          ),
          R.createElement(
            "th",
            {
              className: "player-losses",
            },
            l.get("GUI:NumberLosses"),
          ),
        ),
      ),
      R.createElement(
        "tbody",
        null,
        e.map((s) =>
          R.createElement(
            "tr",
            {
              key: s.name,
              className: P.default({
                selected: t?.toLowerCase() === s.name.toLowerCase(),
                disabled:
                  void 0 === s.points && !s.wins && !s.losses && !s.draws,
              }),
            },
            R.createElement(
              "td",
              {
                className: "player-rank",
              },
              s.rank,
            ),
            R.createElement(
              "td",
              {
                className: "player-rank-icon",
              },
              R.createElement(m.RankIndicator, {
                playerProfile: s,
                strings: l,
              }),
            ),
            R.createElement(
              "td",
              {
                className: "player-name",
              },
              (() => {
                var e,
                  t,
                  i,
                  r =
                    n && a && o === f.WLadderService.CURRENT_SEASON
                      ? ((e = s.name),
                        (i = a),
                        (t = n).leaderboardUrl
                          ? `${t.leaderboardUrl}/player/${t.id}/${i}/` + e
                          : void 0)
                      : void 0;
                return r
                  ? R.createElement(
                      "a",
                      {
                        href: r,
                        target: "_blank",
                        rel: "noopener",
                      },
                      s.displayName || formatDisplayNickname(s.name),
                    )
                  : s.displayName || formatDisplayNickname(s.name);
              })(),
            ),
            i &&
              R.createElement(
                "td",
                {
                  className: "player-points",
                },
                s.points,
              ),
            r &&
              R.createElement(
                "td",
                {
                  className: "player-mmr",
                },
                s.mmr,
              ),
            R.createElement(
              "td",
              {
                className: "player-wins",
              },
              s.wins,
            ),
            R.createElement(
              "td",
              {
                className: "player-losses",
              },
              s.losses ?? 0,
            ),
          ),
        ),
      ),
    ),
    (s || c) &&
      R.createElement(
        "div",
        {
          className: "pagination",
        },
        R.createElement(
          "button",
          {
            className: "first-page",
            disabled: !s || h,
            onClick: u,
          },
          "<<",
        ),
        R.createElement(
          "button",
          {
            className: "prev-page",
            disabled: !s || h,
            onClick: d,
          },
          "<",
        ),
        R.createElement(
          "button",
          {
            className: "next-page",
            disabled: !c || h,
            onClick: g,
          },
          ">",
        ),
        R.createElement(
          "button",
          {
            className: "last-page",
            disabled: !c || h,
            onClick: p,
          },
          ">>",
        ),
      ),
  );
export { __export_Ladder as Ladder };
