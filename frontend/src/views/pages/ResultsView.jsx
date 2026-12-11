import { useResultsController } from '../../controllers/useResultsController';
import ScoreChart from '../components/ScoreChart';
import { progressModel } from '../../models/progressModel';
import TestReport from '../components/TestReport';
import Icon from '../components/Icon';
import { Empty, Err, Meter, PageHeader, Progress } from '../components/ui';

/* Every finished interview test, newest first. */
export default function ResultsView({ go }) {
  const c = useResultsController();

  if (c.open) {
    return (
      <>
        <PageHeader icon="trophy" title="Test result">
          <button className="btn ghost" onClick={c.close}><Icon name="back" size={18} />Back to all results</button>
        </PageHeader>
        <TestReport key={c.open.id} report={c.open} go={go} />
      </>
    );
  }

  return (
    <>
      <PageHeader icon="trophy" title="Results" sub="Every practice test you finished, newest first." />
      {c.results?.length > 1 && (
        <div className="card">
          <h2 className="card-title"><Icon name="trophy" />Test scores over time</h2>
          <p className="lede-small">Your score {progressModel.describe(progressModel.change([...c.results].reverse().map(r => r.percent)))} over {c.results.length} tests.</p>
          <ScoreChart name="Test score" points={[...c.results].reverse().map(r => ({ key: r.id, label: r.title, date: r.date, value: r.percent }))} />
        </div>
      )}
      {c.results?.length === 1 && (
        <div className="card">
          <h2 className="card-title"><Icon name="trophy" />Test scores over time</h2>
          <p className="lede-small">Your first test score is {c.results[0].percent}%. Finish another test to see a chart of how your score changes.</p>
          <button className="btn ghost" onClick={() => go('interview')}>Take another test<Icon name="arrow" size={18} /></button>
        </div>
      )}
      <div className="card">
        {c.results?.length ? (
          <div className="tbl">
            <table>
              <thead><tr><th>Date</th><th>Test</th><th>Score</th><th><span className="sr-only">Open</span></th></tr></thead>
              <tbody>
                {c.results.map(r => (
                  <tr key={r.id}>
                    <td className="mute nowrap">{r.date}</td>
                    <td className="strong-text">{r.skill ? <span className="res-skill"><Icon name="badge" size={16} />{r.title}</span> : r.title}</td>
                    <td>
                      <div className="score-cell">
                        <b className="num">{r.percent}%</b>
                        <Meter percent={r.percent} label={`${r.percent} out of 100`} />
                        <span className="mute small nowrap">{r.correct} of {r.total}</span>
                      </div>
                    </td>
                    <td className="ta-right"><button className="btn ghost" disabled={c.busy} onClick={() => c.view(r.id)}>View</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : c.results && (
          <Empty icon="trophy" title="No results yet">
            <p>No finished tests yet.</p>
            <button className="btn" onClick={() => go('interview')}>Take a mock interview</button>
          </Empty>
        )}
        <Err m={c.err} />
        <Progress on={c.busy} />
      </div>
    </>
  );
}
