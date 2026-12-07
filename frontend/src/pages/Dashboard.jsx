import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

const MODULES = [
  { title: "Upload resume", text: "Parse your resume and see your skills profile.", to: null },
  { title: "Match a job", text: "Compare your resume with a job description.", to: null },
  { title: "Skill gaps", text: "See what is missing, ranked by priority.", to: null },
  { title: "Learning roadmap", text: "Get a week-by-week plan to close your gaps.", to: "/roadmap" },
  { title: "Mock interview", text: "Practise with an AI interviewer and get feedback.", to: null },
  { title: "Settings", text: "Target role, study hours and account options.", to: "/settings" },
];

export default function Dashboard() {
  const { user } = useAuth();

  return (
    <>
      <h1>Welcome{user?.email ? `, ${user.email.split("@")[0]}` : ""}</h1>
      <p className="muted">Pick up where you left off.</p>

      <div className="grid">
        {MODULES.map((m) =>
          m.to ? (
            <Link key={m.title} to={m.to} className="card module">
              <h3>{m.title}</h3>
              <p>{m.text}</p>
            </Link>
          ) : (
            <div key={m.title} className="card module disabled">
              <h3>{m.title}</h3>
              <p>{m.text}</p>
              <span className="badge">Coming soon</span>
            </div>
          )
        )}
      </div>
    </>
  );
}
