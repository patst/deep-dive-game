import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { de } from '../../content/de';
import {
  BALANCE,
  computeStats,
  freeSkillPoints,
  isLevelDone,
  isLevelOpen,
  isUnlocked,
  LEVELS,
  nextPrice,
  shopUpgrades,
  skillCost,
  SKILLS,
  upgradeDef,
  upgradeModifiers,
  type FeatureId,
  type LevelDef,
  type Progress,
  type Reward,
  type SkillId,
  type UpgradeId,
} from '../../core';
import { SKILL_ICONS } from '../skillIcons';

/** The menu on top of the game, or none. */
export type Screen =
  | { name: 'map' | 'shop' | 'skills' | 'pause' }
  | { name: 'feature'; feature: FeatureId }
  | ResultScreen;

interface ResultScreen {
  name: 'won' | 'lost';
  collected: number;
  reward: Reward;
}

export interface MenuActions {
  dive: (level: LevelDef) => void;
  again: () => void;
  resume: () => void;
  quit: () => void;
  openMap: () => void;
  openShop: () => void;
  openSkills: () => void;
  /** The explanation of a new feature has been read; `open` to go there now. */
  explained: (feature: FeatureId, open: boolean) => void;
  buy: (id: UpgradeId) => void;
  toggleSkill: (id: SkillId) => void;
  toggleSound: () => void;
}

interface MenuProps {
  screen: Screen | null;
  progress: Progress;
  muted: boolean;
  actions: MenuActions;
}

export function Menus({ screen, progress, muted, actions }: MenuProps) {
  if (!screen) return null;
  switch (screen.name) {
    case 'map':
      return <LevelMap progress={progress} muted={muted} actions={actions} />;
    case 'shop':
      return <Shop progress={progress} actions={actions} />;
    case 'skills':
      return <Skills progress={progress} actions={actions} />;
    case 'feature':
      return <Feature key={screen.feature} feature={screen.feature} actions={actions} />;
    case 'pause':
      return (
        <Dialog name="pause" title={de.pause.title} lines={[de.kept]}>
          <MainButton data-testid="resume" onClick={actions.resume}>
            {de.pause.resume}
          </MainButton>
          <button data-testid="quit" onClick={actions.quit}>
            {de.pause.quit}
          </button>
          <SoundButton muted={muted} onToggle={actions.toggleSound} />
        </Dialog>
      );
    case 'won':
    case 'lost':
      return <Result screen={screen} total={progress.coins} actions={actions} />;
  }
}

function Result(props: { screen: ResultScreen; total: number; actions: MenuActions }) {
  const { screen, total, actions } = props;
  const won = screen.name === 'won';
  const { skillPoints: points, coins } = screen.reward;
  const lines = [de.result(screen.collected, total)];
  if (points > 0) lines.unshift(de.bossReward.skillPoints(points));
  if (coins > 0) lines.unshift(de.bossReward.coins(coins));
  if (!won && screen.collected > 0) lines.push(de.kept);
  const again = { 'data-testid': 'again', onClick: actions.again, children: de.again };
  const map = { 'data-testid': 'menu', onClick: actions.openMap, children: de.menu };
  // After a win the way on is the map, after a loss another try.
  return (
    <Dialog name={screen.name} title={won ? de.won : de.lost} lines={lines}>
      <MainButton {...(won ? map : again)} />
      <button {...(won ? again : map)} />
    </Dialog>
  );
}

function Feature({ feature, actions }: { feature: FeatureId; actions: MenuActions }) {
  const { title, lines } = de.features[feature];
  return (
    <Dialog name="feature" title={title} lines={lines}>
      <MainButton data-testid="feature-open" onClick={() => actions.explained(feature, true)}>
        {feature === 'skills' ? de.toSkills : de.toShop}
      </MainButton>
      <button data-testid="feature-later" onClick={() => actions.explained(feature, false)}>
        {de.later}
      </button>
    </Dialog>
  );
}

function SoundButton({ muted, onToggle }: { muted: boolean; onToggle: () => void }) {
  return (
    <button data-testid="sound" onClick={onToggle}>
      {muted ? de.sound.off : de.sound.on}
    </button>
  );
}

function LevelMap(props: { progress: Progress; muted: boolean; actions: MenuActions }) {
  const { progress, muted, actions } = props;
  const open = LEVELS.filter((level) => isLevelOpen(progress, level));
  // The first level that still has something to do, or the last one.
  const next = open.find((level) => !isLevelDone(progress, level)) ?? open.at(-1)!;
  return (
    <Box name="map" title={de.title} coins={progress.coins} points={freeSkillPoints(progress)}>
      <ol className="cards">
        {LEVELS.map((level, i) => {
          const { name, about } = de.levels[level.id]!;
          const isOpen = open.includes(level);
          const before = LEVELS[i - 1];
          const done = isLevelDone(progress, level);
          const bossWaits = !done && progress.levelsWon.includes(level.id);
          const ButtonKind = level === next ? MainButton : 'button';
          return (
            <li key={level.id} className={isOpen ? 'card' : 'card locked'}>
              <h2>{`${i + 1}. ${name}`}</h2>
              <p>{isOpen || !before ? about : de.map.locked(de.levels[before.id]!.name)}</p>
              <p className="star">{done ? de.map.won : bossWaits ? de.map.boss : ''}</p>
              <ButtonKind
                data-testid={`dive-${i + 1}`}
                aria-label={`${de.map.open}: ${name}`}
                disabled={!isOpen}
                onClick={() => actions.dive(level)}
              >
                {isOpen ? de.map.open : '🔒'}
              </ButtonKind>
            </li>
          );
        })}
      </ol>
      <div className="buttons">
        {isUnlocked(progress, 'shop') && (
          <button data-testid="shop" onClick={actions.openShop}>
            {de.map.shop}
          </button>
        )}
        {isUnlocked(progress, 'skills') && (
          <button data-testid="skills" onClick={actions.openSkills}>
            {de.map.skills}
          </button>
        )}
        <SoundButton muted={muted} onToggle={actions.toggleSound} />
      </div>
    </Box>
  );
}

function Shop({ progress, actions }: { progress: Progress; actions: MenuActions }) {
  return (
    <Box name="shop" title={de.shop.title} coins={progress.coins}>
      <ul className="cards">
        {shopUpgrades(progress).map((id) => (
          <UpgradeCard key={id} id={id} progress={progress} onBuy={() => actions.buy(id)} />
        ))}
      </ul>
      <div className="buttons">
        <MainButton data-testid="back" onClick={actions.openMap}>
          {de.shop.back}
        </MainButton>
      </div>
    </Box>
  );
}

function Skills({ progress, actions }: { progress: Progress; actions: MenuActions }) {
  const free = freeSkillPoints(progress);
  return (
    <Box name="skills" title={de.skills.title} points={free}>
      <p>{de.skills.free(free)}</p>
      <ul className="cards">
        {SKILLS.map((id) => {
          const { name, about } = de.skill[id];
          const owned = progress.skills.includes(id);
          const possible = owned || skillCost(id) <= free;
          return (
            <li key={id} className={owned ? 'card owned' : 'card'} data-testid={`skill-card-${id}`}>
              <h2>
                <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d={SKILL_ICONS[id]} />
                </svg>
                {name}
              </h2>
              <p>{about}</p>
              <p className="cooldown">{de.skills.cooldown(BALANCE.skills[id].cooldown)}</p>
              <p className="star">{owned ? de.skills.onBoard : ''}</p>
              <button
                className={owned ? '' : 'price'}
                data-testid={`take-${id}`}
                aria-label={`${owned ? de.skills.giveBack : de.skills.take}: ${name}`}
                disabled={!possible}
                onClick={() => actions.toggleSkill(id)}
              >
                {owned ? de.skills.giveBack : `✦ ${skillCost(id)} ${de.skills.take}`}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="buttons">
        <MainButton data-testid="back" onClick={actions.openMap}>
          {de.shop.back}
        </MainButton>
      </div>
    </Box>
  );
}

function UpgradeCard(props: { id: UpgradeId; progress: Progress; onBuy: () => void }) {
  const { id, progress, onBuy } = props;
  const { upgrades, coins } = progress;
  const { name, value } = de.upgrades[id];
  const { steps } = upgradeDef(id);
  const bought = upgrades[id] ?? 0;
  const price = nextPrice(id, upgrades);
  const now = computeStats(upgradeModifiers(upgrades))[id];
  const then = computeStats(upgradeModifiers({ ...upgrades, [id]: bought + 1 }))[id];
  return (
    <li className="card" data-testid={`upgrade-${id}`}>
      <h2>{name}</h2>
      <p className="steps" role="img" aria-label={de.shop.step(bought, steps)}>
        {Array.from({ length: steps }, (_, i) => (
          <i key={i} className={i < bought ? 'on' : ''} />
        ))}
      </p>
      <p>{price === null ? value(now) : value(now, then)}</p>
      {price === null ? (
        <p className="star">{de.shop.full}</p>
      ) : (
        <button
          className="price"
          data-testid={`buy-${id}`}
          aria-label={de.shop.buy(price, name)}
          disabled={price > coins}
          onClick={onBuy}
        >
          <i className="coin" />
          {price}
        </button>
      )}
      <p className="missing">
        {price !== null && price > coins ? de.shop.missing(price - coins) : ''}
      </p>
    </li>
  );
}

function Dialog(props: { name: string; title: string; lines: string[]; children: ReactNode }) {
  return (
    <Box name={props.name} title={props.title}>
      {props.lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
      <div className="buttons">{props.children}</div>
    </Box>
  );
}

function Box(props: {
  name: string;
  title: string;
  coins?: number;
  /** Skill points; shown from the first one on. */
  points?: number;
  children: ReactNode;
}) {
  const { name, title, coins, points = 0, children } = props;
  return (
    <div className="panel">
      <div className="box" role="dialog" aria-label={title} data-testid={`panel-${name}`}>
        <header>
          <h1>{title}</h1>
          {coins !== undefined && (
            <span className="purse" role="img" aria-label={de.coins(coins)} data-testid="purse">
              <i className="coin" />
              {coins}
            </span>
          )}
          {points > 0 && (
            <span
              className="purse"
              role="img"
              aria-label={de.skillPoints(points)}
              data-testid="skill-points"
            >
              {`✦ ${points}`}
            </span>
          )}
        </header>
        {children}
      </div>
    </div>
  );
}

/** The most likely choice; has the focus, so Enter or the space bar is enough. */
function MainButton(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return <button ref={ref} className="main" {...props} />;
}
