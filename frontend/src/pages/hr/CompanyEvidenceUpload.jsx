export default function CompanyEvidenceUpload({ title, detail, file, savedName, onChange, heading: Heading = 'h2' }) {
  const visibleName = file?.name || savedName
  const fileStatus = file ? 'Selected for submission' : 'Saved for resubmission'
  const actionLabel = visibleName ? 'Replace file' : 'Choose file'

  return (
    <section className="hr-card hr-verification-doc">
      <Heading>{title}</Heading>
      <p>{detail}</p>
      <div className="hr-evidence-file-status" data-attached={Boolean(visibleName)} role="status">
        {visibleName ? (
          <>
            <span className="hr-evidence-file-label">{fileStatus}</span>
            <strong className="hr-evidence-file-name">{visibleName}</strong>
            {file && savedName && file.name !== savedName && (
              <span className="hr-evidence-file-previous">Replaces {savedName} when submitted</span>
            )}
          </>
        ) : <span>No file selected · Maximum 5 MB</span>}
      </div>
      <label className="hr-doc-button">
        {actionLabel}
        <input
          type="file"
          aria-label={`${actionLabel} for ${title}`}
          accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
          onChange={onChange}
        />
      </label>
    </section>
  )
}
