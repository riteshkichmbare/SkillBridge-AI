import { useId } from 'react';
import { useVideosController } from '../../controllers/useVideosController';
import Icon from './Icon';

/** "Video lectures" on a roadmap task: opens a row of full courses on YouTube, with thumbnails. */
export function VideoButton({ v, topic, panelId }) {
  return (
    <button type="button" className="res-link" aria-expanded={v.open} aria-controls={panelId} aria-label={`Video lectures on ${topic}`}
      onClick={e => { e.preventDefault(); v.toggle(); }}>
      <Icon name="video" size={14} />Video lectures
    </button>
  );
}

export function VideoRow({ v, topic, id }) {
  if (!v.open) return null;
  return (
    <div id={id} className="vl no-print" role="region" aria-label={`Video lectures on ${topic}`} aria-busy={v.loading}>
      {v.loading ? (
        <div className="vl-row">{[0, 1, 2].map(i => <div key={i} className="vl-card vl-skeleton" aria-hidden="true"><span className="vl-thumb" /><span className="vl-line" /><span className="vl-line short" /></div>)}</div>
      ) : v.videos.length ? (
        <>
          <div className="vl-row">
            {v.videos.map(video => (
              <a key={video.id} className="vl-card" href={video.url} target="_blank" rel="noreferrer" aria-label={`${video.title}, by ${video.channel}${video.duration ? `, ${video.duration} long` : ''} (opens YouTube)`}>
                <span className="vl-thumb">
                  <img src={video.thumbnail} alt="" loading="lazy" referrerPolicy="no-referrer" />
                  <span className="vl-play" aria-hidden="true"><Icon name="play" size={30} /></span>
                  {video.duration && <span className="vl-time">{video.duration}</span>}
                </span>
                <b className="vl-title">{video.title}</b>
                <span className="vl-channel">{video.channel}</span>
              </a>
            ))}
          </div>
          <a className="vl-more" href={v.search} target="_blank" rel="noreferrer">More {topic} courses on YouTube<Icon name="arrow" size={15} /></a>
        </>
      ) : (
        <a className="vl-card vl-search" href={v.search} target="_blank" rel="noreferrer">
          <span className="vl-thumb"><span className="vl-play" aria-hidden="true"><Icon name="play" size={30} /></span></span>
          <span><b className="vl-title">Search YouTube for {topic} courses</b><span className="vl-channel">Full courses for beginners, newest results</span></span>
        </a>
      )}
    </div>
  );
}

/** Both parts, sharing one state. The button goes with the task's links, the row below them. */
export function useVideoLectures(roadmapId, item) {
  const v = useVideosController(roadmapId, item);
  const id = useId();
  return {
    button: <VideoButton v={v} topic={item.topic} panelId={id} />,
    row: <VideoRow v={v} topic={item.topic} id={id} />,
  };
}
