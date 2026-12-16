import { useLoad } from '../../controllers/useLoad';
import { activityModel } from '../../models/activityModel';
import { authModel } from '../../models/authModel';
import PrintButton from '../components/PrintButton';
import { Err, PageHeader, Progress } from '../components/ui';

/** One saved value: text, a number, a list of texts, { date }, { image } or { activity }. */
function Value({ of: value }) {
  if (Array.isArray(value)) return <ul>{value.map((line, i) => <li key={i}>{line}</li>)}</ul>;
  if (value?.date) return activityModel.time(value.date);
  if (value?.image) return <img src={value.image} alt="" />;
  if (value?.activity) return activityModel.describe(value.activity).text;
  return value;
}

const Table = ({ columns, rows }) => (
  <div className="mydata-scroll">
    <table>
      <thead><tr>{columns.map(name => <th key={name} scope="col">{name}</th>)}</tr></thead>
      <tbody>{rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}><Value of={cell} /></td>)}</tr>)}</tbody>
    </table>
  </div>
);

/* Everything saved about the user, to read or to save as a PDF. Opened from Settings. */
export default function MyDataView({ go }) {
  const { data, busy, err } = useLoad(authModel.exportData);

  return (
    <div className="mydata">
      <button className="link back-link" onClick={() => go('settings')}>← Settings</button>
      <PageHeader icon="user" title="Your data" sub="Everything SkillSetu has saved about you. To download it, press “Save as PDF” and choose “Save as PDF” as the printer.">
        {data && <PrintButton name={`My data, ${data.date.slice(0, 10)}`} />}
      </PageHeader>
      <Err m={err} />
      <Progress on={busy} />
      {data && (
        <>
          {data.sections.map(section => (
            <section className="card" key={section.title}>
              <h2>{section.title}</h2>
              {section.items.map((item, i) => (
                <div className="mydata-item" key={i}>
                  {item.title && <h3>{item.title}</h3>}
                  {item.rows.length > 0 && <dl>{item.rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd><Value of={value} /></dd></div>)}</dl>}
                  {item.table?.rows.length > 0 && <Table {...item.table} />}
                </div>
              ))}
            </section>
          ))}
          <section className="card">
            <h2>What is not in this copy</h2>
            <ul>
              <li>Your password, login tokens, two-step verification secret and backup codes. They are stored hashed or protected, and putting them in a file would not be safe.</li>
              <li>The resume files you uploaded. What we read from them is above. Email us if you need the files.</li>
              <li>Notes that a company wrote for itself about an application, and the details of people who applied to a company&apos;s jobs.</li>
            </ul>
            <p>Questions about your data? Email <a href="mailto:skillsetu32@gmail.com">skillsetu32@gmail.com</a>.</p>
          </section>
        </>
      )}
    </div>
  );
}
