import { useState } from 'react'
import Card from './Card'
import Icon from './Icon'
import DocumentPreview from '../common/DocumentPreview'
import { companyEvidenceUrl } from '../../services/adminApi'

function EvidenceFilename({ filename }) {
  if (!filename) return 'Not provided'
  if (!/\.pdf$/i.test(filename)) return filename
  return (
    <span className="adm-evidence-file">
      <span className="adm-evidence-file-type">PDF</span>
      <span>{filename}</span>
    </span>
  )
}

export default function CompanySubmissionEvidence({ company }) {
  const documents = [
    { kind: 'registration', title: 'Company registration document', filename: company.registrationEvidenceName },
    { kind: 'authority', title: 'Representative authorisation letter', filename: company.authorityEvidenceName },
  ].map(document => ({ ...document, url: companyEvidenceUrl(company.id, document.kind) }))
  const statement = company.declarationConfirmed
    ? 'The recruiter stated that they are authorised to recruit for this company and that the submitted details are accurate.'
    : 'The recruiter did not confirm that they are authorised to recruit for this company or that the submitted details are accurate.'

  return <CompanyEvidenceCard documents={documents} statement={statement} />
}

export function CompanyEvidenceCard({ documents, statement }) {
  const [preview, setPreview] = useState(null)

  return (
    <>
      <Card title={<span className="adm-review-card-title"><Icon name="search" /> Submitted evidence</span>}
        className="adm-account-details adm-company-review-evidence">
        {documents.length === 0 && <p>No documents were attached to this request.</p>}
        <dl className="adm-detail">
          {documents.map(document => (
            <div key={document.kind}>
              <dt>{document.title}</dt>
              <dd className="adm-evidence-preview-row">
                <EvidenceFilename filename={document.filename} />
                {document.filename && <button type="button" className="adm-btn adm-btn--outline"
                  aria-label={`Preview ${document.title}`} aria-haspopup="dialog" onClick={() => setPreview(document)}>
                  <Icon name="search" /> Preview document
                </button>}
              </dd>
            </div>
          ))}
          <div>
            <dt>Recruiter’s statement</dt>
            <dd>{statement}</dd>
          </div>
        </dl>
      </Card>
      {preview && <DocumentPreview title={preview.title} filename={preview.filename}
        evidenceUrl={preview.url}
        closeClassName="adm-btn adm-btn--outline" downloadClassName="adm-btn adm-btn--tint"
        downloadIcon={<Icon name="download" />}
        onClose={() => setPreview(null)} />}
    </>
  )
}
