import portfolio from '@/lib/portfolio.json';
export default function Experience() {
  return <section id="experience" className="section wrap" aria-labelledby="experience-title">
    <div className="section-head"><h2 id="experience-title">Experience</h2><p>From panel wiring to plant-floor automation.</p></div>
    <ol className="timeline">{portfolio.experience.map(job => <li key={job.date} className="job">
      <p className="job-date">{job.date}{'current' in job && job.current && <span className="badge">Current</span>}</p>
      <div><h3>{job.role}</h3><p className="job-place">{job.company} · {job.location}</p><p className="job-summary">{job.summary}</p>
        {job.highlights.length > 0 && <ul className="job-points">{job.highlights.map(point => <li key={point}>{point}</li>)}</ul>}</div>
    </li>)}</ol>
    <h3 className="sub-head">Education</h3>
    <ul className="education">{portfolio.education.map(item => <li key={item.credential}><span className="job-date">{item.date}</span><div><strong>{item.credential}</strong><span>{item.school}</span></div></li>)}</ul>
  </section>;
}
