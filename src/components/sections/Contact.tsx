import { resumePath, site } from '@/lib/site';
export default function Contact() {
  return <section id="contact" className="section wrap contact" aria-labelledby="contact-title">
    <div className="section-head"><h2 id="contact-title">Let&rsquo;s talk</h2><p>Hiring for automation, controls or commissioning in the GTA? I&rsquo;d like to hear from you.</p></div>
    <div className="contact-grid">
      <ul className="contact-links">
        <li><span>Email</span><a href={`mailto:${site.email}`}>{site.email}</a></li>
        <li><span>Phone</span><a href={site.phoneHref}>{site.phone}</a></li>
        <li><span>LinkedIn</span><a href={site.linkedin} target="_blank" rel="noopener noreferrer">in/sagar-jayswal</a></li>
        <li><span>Résumé</span><a href={resumePath} download>Download PDF</a></li>
      </ul>
      <form className="form" action={`https://formsubmit.co/${site.email}`} method="POST">
        <input type="hidden" name="_subject" value="New portfolio enquiry for Sagar Jayswal" /><input type="hidden" name="_template" value="table" /><input type="hidden" name="_captcha" value="false" /><input type="hidden" name="_next" value={`${site.url}#sent`} />
        <label>Name<input name="name" autoComplete="name" required /></label>
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label className="wide">Message<textarea name="message" rows={4} required /></label>
        <button className="btn wide" type="submit">Send message</button>
        <p id="sent" className="sent wide" role="status">Thanks, your message was sent.</p>
      </form>
    </div>
    <footer className="footer"><span>© {new Date().getFullYear()} {site.name}</span><span>{site.location}</span><a href="#top">Back to top</a></footer>
  </section>;
}
