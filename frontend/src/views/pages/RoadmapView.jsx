import { useState } from 'react';
import { useRoadmapController } from '../../controllers/useRoadmapController';
import { roadmapModel } from '../../models/roadmapModel';
import Icon from '../components/Icon';
import PrintButton from '../components/PrintButton';
import SkillQuest from '../components/SkillQuest';
import { useVideoLectures } from '../components/VideoLectures';
import { DateField, Empty, Err, Field, PageHeader, Progress, ProgressBar } from '../components/ui';

/* Roadmap (S6–S10) */
export default function RoadmapView({ match, go, prefs }) {
  const { hours, setHours, date, setDate, dateLimits, roadmaps, busy, err, generate, toggleItem } = useRoadmapController({ match, prefs });

  return (
    <>
      <PageHeader icon="map" title="Learning roadmap" sub="A week-by-week plan for your skill gaps, with free learning links." />
      <div className="card no-print">
        {match?.match_id ? (
          <>
            <h2 className="card-title"><Icon name="spark" />Plan a new roadmap</h2>
            <p>For <b>{match.title}</b></p>
            <div className="row plan-row">
              <div>
                <Field label="Hours per week" type="number" min="1" max="60" value={hours} onChange={e => setHours(e.target.value)} />
              </div>
              <div>
                <DateField label="Target date" {...dateLimits} value={date} onChange={e => setDate(e.target.value)} />
              </div>
            </div>
            <div className="row" style={{ marginTop: '.8rem' }}>
              <button className="btn" disabled={busy || !date} onClick={generate}><Icon name="spark" size={18} />Generate roadmap</button>
            </div>
          </>
        ) : (
          <Empty icon="target" title="No job chosen yet">
            <p>Run a job match first, then build a roadmap from its gaps.</p>
            <button className="btn" onClick={() => go('match')}>Go to job match</button>
          </Empty>
        )}
        <Err m={err} />
        <Progress on={busy} />
      </div>
      {roadmaps.map(r => <RoadmapCard key={r.id} roadmap={r} onToggle={item => toggleItem(r.id, item)} />)}
    </>
  );
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Where the user should be this week, and a weekly reminder for their calendar. */
function Reminder({ roadmap }) {
  const [day, setDay] = useState(6);
  const [time, setTime] = useState('10:00');
  const now = roadmapModel.thisWeek(roadmap);

  const download = () => {
    const file = new Blob([roadmapModel.calendarFile(roadmap, day, time)], { type: 'text/calendar' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = 'skillbridge-study-reminder.ics';
    link.click();
    URL.revokeObjectURL(link.href);
  };

  return (
    <div className="reminder-box no-print">
      {now && (
        <p className={`reminder ${now.due ? 'due' : ''}`}>
          <Icon name="bell" size={16} />
          <span>
            <b>This is week {now.week} of {now.weeks}.</b>{' '}
            {now.due
              ? `${now.due} ${now.due === 1 ? 'task is' : 'tasks are'} due by now, about ${now.dueHours} hours.`
              : 'You are on track. Nice work.'}
          </span>
        </p>
      )}
      <div className="reminder-form">
        <span>Remind me every</span>
        <select aria-label="Reminder day" value={day} onChange={e => setDay(+e.target.value)}>
          {DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
        </select>
        <span>at</span>
        <input type="time" aria-label="Reminder time" value={time} onChange={e => setTime(e.target.value || '10:00')} />
        <button className="btn ghost" onClick={download}><Icon name="calendar" size={18} />Add to my calendar</button>
      </div>
      <p className="mute small">Downloads a calendar file. Open it to add a weekly study reminder{roadmap.target ? ` until ${roadmap.target}` : ''} to Google, Outlook or Apple Calendar.</p>
    </div>
  );
}

/** Always shown: the checked link for the topic, or a search for beginner tutorials. */
function ReadingLink({ item }) {
  const { url, checked } = roadmapModel.readingLink(item);
  return (
    <a href={url} target="_blank" rel="noreferrer" className="res-link" aria-label={checked ? `Learning resource on ${item.topic}` : `Reading: ${item.topic} tutorials (opens a web search)`}>
      <Icon name="book" size={14} />{checked ? 'Learning resource' : 'Read tutorials'}
    </a>
  );
}

/** One task: its checkbox, something to read, video lectures and the game. */
function Task({ roadmapId, item, onToggle, onPlay }) {
  const videos = useVideoLectures(roadmapId, item);
  return (
    <div className="task-wrap">
      <label className={`task ${item.done ? 'done' : ''}`}>
        <input type="checkbox" checked={item.done} onChange={() => onToggle(item)} />
        <span className="grow">
          <b>{item.topic}</b> <span className="tag">{item.hours} h</span>
          <span className="task-text">{item.task}</span>
          <span className="task-links no-print">
            <ReadingLink item={item} />
            {videos.button}
            <button type="button" className="res-link play" aria-label={`Play to learn: ${item.topic}`} onClick={e => { e.preventDefault(); onPlay(item); }}><Icon name="play" size={14} />Play to learn</button>
          </span>
        </span>
      </label>
      {videos.row}
    </div>
  );
}

function RoadmapCard({ roadmap, onToggle }) {
  // The task whose Skill Quest game is open.
  const [playing, setPlaying] = useState(null);
  const left = roadmap.weeks.flatMap(w => w.items).filter(i => !i.done).reduce((sum, i) => sum + i.hours, 0);
  return (
    <div className="card roadmap">
      <div className="rm-head">
        <div className="grow">
          <h2>{roadmap.title}</h2>
          <p className="mute small"><Icon name="clock" size={14} /> {left} hours left · {roadmap.weeks.length} {roadmap.weeks.length === 1 ? 'week' : 'weeks'}</p>
        </div>
        <span className={`rm-pct ${roadmap.percent === 100 ? 'done' : ''}`}>{roadmap.percent === 100 ? <Icon name="trophy" size={22} /> : <Icon name="map" size={22} />}</span>
      </div>
      {roadmap.note && <p className="note">{roadmap.note}</p>}
      <ProgressBar percent={roadmap.percent} />
      <p className="rm-done">{roadmap.percent}% complete</p>
      {roadmap.percent < 100 && <Reminder roadmap={roadmap} />}
      <div className="row no-print rm-actions"><PrintButton name={`Roadmap, ${roadmap.title}`} /></div>
      <ol className="timeline">
        {roadmap.weeks.map(({ week, items }) => {
          const done = items.every(i => i.done);
          return (
            <li key={week} className={done ? 'done' : ''}>
              <span className="tl-dot" aria-hidden="true">{done ? <Icon name="check" size={14} /> : week}</span>
              <h3>Week {week}</h3>
              {items.map(item => <Task key={item.id} roadmapId={roadmap.id} item={item} onToggle={onToggle} onPlay={setPlaying} />)}
            </li>
          );
        })}
      </ol>
      {playing && <SkillQuest roadmapId={roadmap.id} item={playing} onClose={() => setPlaying(null)} />}
    </div>
  );
}
