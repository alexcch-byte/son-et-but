import { useEffect, useState } from 'react';
import {
  buildable, getWord, grammar, lessonFor, lineKey, spellable, spellKey, themes, tiles, units, type GrammarItem, type GrammarUnit, type SoundUnit, type Theme, type Word,
} from '../lib/content';
import { say } from '../lib/audio';
import { saveSession } from '../lib/db';
import { bestStars, loadProgress, starsFor, useProgress } from '../lib/progress';
import { goRound, pickGrammar, pickSounds, pickVocab, shuffle, type SoundTurn, type VocabTurn } from '../lib/scheduler';
import type { Maze } from '../lib/maze';
import { Build, type Puzzle } from './Build';
import { Game as Nets } from './Game';
import { Grammar } from './Grammar';
import { Memory } from './Memory';
import { newMaze, Quiz } from './Quiz';
import { Icon, Picture, Stars, T } from './parts';

export type GameId = 'easy' | 'memory' | 'balloon' | 'maze' | 'nets' | 'word' | 'phrase' | 'grammar';
type Level = SoundUnit | Theme | GrammarUnit;
const games: { id: GameId; emoji: string; fr: string; en: string; about: string; aboutEn: string }[] = [
  { id: 'nets', emoji: '🏒', fr: 'Les filets', en: 'Sound nets', about: 'Quel son entends-tu ?', aboutEn: 'Which sound do you hear?' },
  { id: 'easy', emoji: '👆', fr: 'Touche l’image', en: 'Easy pick', about: 'Écoute et trouve l’image.', aboutEn: 'Listen and find the picture.' },
  { id: 'memory', emoji: '🃏', fr: 'Les paires', en: 'Memory match', about: 'Trouve deux images pareilles.', aboutEn: 'Find two pictures that match.' },
  { id: 'balloon', emoji: '🎈', fr: 'Les ballons', en: 'Balloon pop', about: 'Éclate le bon ballon.', aboutEn: 'Pop the right balloon.' },
  { id: 'maze', emoji: '🐧', fr: 'Le labyrinthe', en: 'Maze', about: 'Aide le manchot à se rendre au but.', aboutEn: 'Help the penguin reach the net.' },
  { id: 'word', emoji: '🔤', fr: 'Construis le mot', en: 'Word builder', about: 'Mets les lettres en ordre.', aboutEn: 'Put the letters in order.' },
  { id: 'phrase', emoji: '🧱', fr: 'Construis la phrase', en: 'Sentence builder', about: 'Mets les mots en ordre.', aboutEn: 'Put the words in order.' },
  { id: 'grammar', emoji: '🧠', fr: 'La grammaire', en: 'Grammar', about: 'Choisis le bon petit mot.', aboutEn: 'Learn a rule, then choose the right word.' },
];

export const wordPuzzle = (w: Word): Puzzle => ({ id: w.id, key: spellKey(w.id), pieces: w.graphemes, article: w.article, picture: w.picture, en: w.en });
type Round = { game: 'grammar'; unit: GrammarUnit; turns: GrammarItem[] } | { game: 'nets'; unit: SoundUnit; turns: SoundTurn[] } | { game: 'easy' | 'balloon' | 'maze'; turns: VocabTurn[]; maze?: Maze }
  | { game: 'memory'; words: string[] } | { game: 'word' | 'phrase'; puzzles: Puzzle[] };

async function newRound(game: GameId, level: Level): Promise<Round> {
  const { cards } = await loadProgress();
  if ('sounds' in level) return { game: 'nets', unit: level, turns: pickSounds(level, cards) };
  if ('items' in level) return { game: 'grammar', unit: level, turns: pickGrammar(level, cards) };
  if (game === 'word') return { game, puzzles: goRound(spellable(level), 5).map(wordPuzzle) };
  if (game === 'phrase') return { game, puzzles: shuffle(buildable(lessonFor(level.id))).slice(0, 5)
    .map((l) => ({ id: l.id, key: lineKey(l.id), pieces: tiles(l.fr), picture: l.picture, en: l.en })) };
  if (game === 'memory') return { game, words: [...new Set(pickVocab(level, cards, 12, 3).turns.map((t) => t.word))].concat(shuffle(level.words)).filter((w, i, a) => a.indexOf(w) === i).slice(0, 4) };
  const maze = game === 'maze' ? newMaze() : undefined;
  return { game: game as 'easy', turns: pickVocab(level, cards, maze ? maze.path.length - 1 : 8).turns, maze };
}

/** first opens one game straight away; Back from its levels then closes. */
export function Games({ first, onClose }: { first?: GameId; onClose: () => void }) {
  const [game, setGame] = useState<GameId | undefined>(first);
  const [index, setIndex] = useState<number>();
  const [round, setRound] = useState<Round>();
  const [won, setWon] = useState<number>();
  const progress = useProgress();
  const best = bestStars(progress.sessions);
  const info = games.find((g) => g.id === game);
  const levels: Level[] = !game ? [] : game === 'grammar' ? grammar : game === 'nets' ? units : game === 'phrase' ? themes.filter((t) => buildable(lessonFor(t.id)).length >= 3) : themes.filter((t) => game !== 'word' || spellable(t).length >= 5);

  async function start(i: number) {
    setIndex(i);
    setWon(undefined);
    setRound(undefined);
    const level = levels[i];
    if ('words' in level) void say(`theme-${level.id}`);
    setRound(await newRound(game!, level));
  }
  function finish(stars: number, firstTry: number, total: number) {
    setWon(stars);
    void say('bravo');
    void saveSession({ game, level: `${game}:${levels[index!].id}`, stars, firstTry, total });
  }
  const back = () => { if (round || index !== undefined) { setRound(undefined); setIndex(undefined); setWon(undefined); } else if (game && !first) setGame(undefined); else onClose(); };
  const label = (l: Level) => 'sounds' in l ? l.sounds.map((s) => s.id).join(' / ') : l.fr;

  const level = index === undefined ? undefined : levels[index];
  const from = (total: number) => (first: number) => finish(starsFor(total - first), first, total);
  return (
    <div className="overlay">
      <TopBar title={level ? label(level) : info ? info.fr : 'Les jeux'} emoji={info?.emoji ?? '🎮'} close={!game || (!!first && !level)} onBack={back} />
      {!game && <div className="body">
        <div className="hub">{games.map((g) => (
          <button key={g.id} onClick={() => setGame(g.id)}><span className="picture">{g.emoji}</span><b><T fr={g.fr} en={g.en} /></b><T fr={g.about} en={g.aboutEn} /></button>))}</div>
      </div>}
      {game && !level && <div className="body">
        <p className="intro"><T fr={info!.about} en={info!.aboutEn} /></p>
        <div className="levels">{levels.map((l, i) => (
          <button key={l.id} onClick={() => start(i)}>
            {'sounds' in l ? <span className="pair">{l.sounds.map((s, n) => <span key={s.id} className={`net${n}`}><b>{s.id}</b><Picture of={getWord(s.anchor).picture} /></span>)}</span>
              : <><Picture of={l.picture} /><b><T fr={l.fr} en={l.en} /></b></>}
            <Stars n={best.get(`${game}:${l.id}`) ?? 0} />
          </button>))}</div>
      </div>}
      {level && won === undefined && round && (
        round.game === 'grammar' ? <Grammar unit={round.unit} turns={round.turns} onDone={from(round.turns.length)} />
          : round.game === 'nets' ? <Nets unit={round.unit} turns={round.turns} onDone={from(round.turns.length)} />
          : round.game === 'memory' ? <Memory words={round.words} onDone={(stars) => finish(stars, round.words.length, round.words.length)} />
          : round.game === 'word' || round.game === 'phrase' ? <Build kind={round.game} puzzles={round.puzzles} onDone={from(round.puzzles.length)} />
          : 'turns' in round && <Quiz look={round.game} turns={round.turns} maze={round.maze} onDone={from(round.turns.length)} />)}
      {won !== undefined && <div className="body"><div className="win">
        <span className="picture">🎉{info!.emoji}</span><h2><T fr="Bravo !" en="Well done!" /></h2><Stars n={won} />
        <div className="row">
          <button className="btn green" onClick={back}><Icon name="thumb" /><T fr="C’est fini" en="All done" /></button>
          <button className="btn" onClick={() => start(index!)}><Icon name="again" /><T fr="Encore" en="Play again" /></button>
          {index! + 1 < levels.length && <button className="btn" onClick={() => start(index! + 1)}><Icon name="next" /><T fr="Le prochain" en="Next level" /></button>}
        </div></div></div>}
    </div>
  );
}

export function TopBar({ title, emoji, close, onBack }: { title: string; emoji: string; close?: boolean; onBack: () => void }) {
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);
  return (
    <header className="topbar">
      <button className="btn plain" onClick={onBack}><Icon name={close ? 'close' : 'back'} /><T fr={close ? 'Fermer' : 'Retour'} en={close ? 'Close' : 'Back'} /></button>
      <h2><span aria-hidden="true">{emoji}</span> {title}</h2>
    </header>
  );
}
