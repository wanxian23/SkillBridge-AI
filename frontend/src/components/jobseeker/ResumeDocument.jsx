import '../../styles/jobseeker/ResumeDocument.css'

export default function ResumeDocument({ document, paperRef, showHeader = true, className = '', inactive = false }) {
  return (
    <article ref={paperRef} className={`resume-document ${className}`} aria-label="Resume preview" data-inactive={inactive || undefined}>
      {showHeader && <header className="resume-document__header">
        <div>
          <h2>{document.name}</h2>
          {document.contact && <p className="resume-document__contact">{document.contact}</p>}
        </div>
        {document.photo && <img src={document.photo} alt="Resume photo" />}
      </header>}
      {document.sections.map(section => (
        <section key={section.title}>
          <h3>{section.title}</h3>
          {section.blocks.map(({ label, title, date, subtitle, metadata, text, bulleted }, index) => (
            <div key={index}>
              {(title || date) && (
                <div className="resume-document__entry">
                  <strong>{title}</strong>
                  {date && <span>{date}</span>}
                </div>
              )}
              {subtitle && <p className="resume-document__subtitle">{subtitle}</p>}
              {metadata && <p className="resume-document__metadata">{metadata}</p>}
              {text && (label ? (
                <dl className="resume-document__detail"><dt>{label}</dt><dd>{text}</dd></dl>
              ) : <p className={`resume-document__body${bulleted ? ' resume-document__bullet' : ''}`}>{text}</p>)}
            </div>
          ))}
        </section>
      ))}
    </article>
  )
}
