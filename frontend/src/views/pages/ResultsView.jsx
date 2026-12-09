import { useResultsController } from '../../controllers/useResultsController';
import TestReport from '../components/TestReport';
import { Err, Progress } from '../components/ui';

/* Every finished interview test, newest first. */
export default function ResultsView({ go }) {
  const c = useResultsController();

  if (c.open) {
    return (
      <>
        <h1>Test result</h1>
        <button className="btn ghost" onClick={c.close}>Back to all results</button>
        <TestReport key={c.open.id} report={c.open} go={go} />
      </>
    );
  }

  return (
    <>
      <h1>Results</h1>
      <div className="card">
        {c.results?.length ? (
          <div className="tbl">
            <table>
              <thead><tr><th>Date</th><th>Job</th><th>Score</th><th /></tr></thead>
              <tbody>
                {c.results.map(r => (
                  <tr key={r.id}>
                    <td>{r.date}</td>
                    <td>{r.title}</td>
                    <td><b>{r.percent}%</b> <span className="mute">({r.correct} of {r.total})</span></td>
                    <td><button className="btn ghost" disabled={c.busy} onClick={() => c.view(r.id)}>View</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : c.results && (
          <>
            <p>No finished tests yet.</p>
            <button className="btn ghost" onClick={() => go('interview')}>Take a mock interview</button>
          </>
        )}
        <Err m={c.err} />
        <Progress on={c.busy} />
      </div>
    </>
  );
}
