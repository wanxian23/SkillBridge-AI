import { useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Footer from '../../components/common/Footer'
import '../../styles/hr.css'
import { candidates, nav, SideIcon } from './HrShared'
import { DashboardPage } from './screens/DashboardPage'
import { VacancyListPage, VacancyEditorPage } from './screens/VacanciesPage'
import { AllApplicantsPage, ApplicantsPage } from './screens/ApplicantsPage'
import { CandidateReviewPage, ApplicantDecisionPage, ShortlistedPage, ApplicantEvidencePage } from './screens/CandidatePages'
import { CompanyProfilePage } from './screens/CompanyProfilePage'
import { VerificationPage } from './screens/VerificationPage'

const candidates = [
 {name:'Daniel Tan',initials:'DT',role:'Junior Software Developer',score:91,state:'In review',skills:'Java · SQL · Git · Docker',degree:'IT degree meets',experience:'IT Intern',color:'blue'},
 {name:'Farah Lee',initials:'FL',role:'Junior Software Developer',score:76,state:'Submitted',skills:'Java · Git · Unit testing',degree:'IT degree meets',experience:'6 months',color:'pink'},
 {name:'Aina Rahman',initials:'AR',role:'Junior Software Developer',score:74,state:'In review',skills:'Java · MySQL · Git · Testing',degree:'IT degree meets',experience:'IT Intern',color:'mint'},
 {name:'Aina Rahman',initials:'AR',role:'Graduate QA Analyst',score:88,state:'Shortlisted',skills:'Testing · SQL · Jira',degree:'IT degree meets',experience:'Internship',color:'mint'},
]
const vacancies=[{title:'Junior Software Developer',place:'Melaka',type:'Full-time',closing:'30 Nov 2026',status:'Published',count:12},{title:'Graduate QA Analyst',place:'Kuala Lumpur',type:'Full-time',closing:'30 Nov 2026',status:'Published',count:6},{title:'Junior Software Developer',place:'Selangor',type:'Full-time',closing:'Draft',status:'Draft',count:0}]
const nav=[['dashboard','Recruiter dashboard','home'],['vacancies','Vacancies','briefcase'],['applicants/all','Applicants','person'],['company','Company profile','building'],['verification/1','Verification status','shield']]
function SideIcon({type}){const paths={home:<path d="m2.5 7 5.5-4.5L13.5 7v6.5h-4v-4h-3v4h-4z"/>,briefcase:<><rect x="2" y="5" width="12" height="8.5" rx="1.5"/><path d="M5.5 5V3.5h5V5M2 8.5h12M6.5 8.5v1.5h3V8.5"/></>,person:<><circle cx="8" cy="5" r="2.5"/><path d="M3 13c.4-2.4 2.1-3.5 5-3.5s4.6 1.1 5 3.5"/></>,building:<><rect x="2.5" y="2" width="11" height="12" rx="1"/><path d="M5 5h1m3 0h1M5 8h1m3 0h1M6 14v-3h4v3"/></>,shield:<><path d="M8 1.8 13 4v3.8c0 3.1-2 5.1-5 6.4-3-1.3-5-3.3-5-6.4V4z"/><path d="m5.5 7.5 1.6 1.6 3.4-3.4"/></>};return <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">{paths[type]}</svg>}
function Badge({children,type=''}){return <span className={`hr-badge ${type}`}>{children}</span>}
function Button({children,kind='',...props}){return <button className={`hr-button ${kind}`} {...props}>{children}</button>}
function Field({label,value,placeholder,type='text'}){return <label className="hr-field"><span>{label}</span><input type={type} defaultValue={value} placeholder={placeholder}/></label>}
function Header({eyebrow,title,subtitle,action}){return <header className="hr-header"><div><div className="hr-eyebrow">{eyebrow}</div><h1>{title}</h1><p>{subtitle}</p></div>{action&&<div className="hr-header-action">{action}</div>}</header>}
function AiCard({assistant,setAssistant,candidate}){const states=['Home','Summary','Match','Questions','Links','Sources','Draft'];const body={Home:'Ask about a candidate, compare requirements, or prepare your next step.',Summary:`${candidate.name} shows a 74% documented match. Java and SQL are evidenced; Docker needs review.`,Match:'The score uses documented skills and education. Experience is excluded because this vacancy does not require it.',Questions:'1. Tell us about your Java project. 2. How did you test your application? 3. What have you used Docker for?',Links:'Open the vacancy criteria or candidate supporting evidence to review the original details.',Sources:'Source: candidate profile, project description, education and experience entries. Unknown evidence is not treated as a mismatch.',Draft:`Hi ${candidate.name.split(' ')[0]}, thanks for applying. Could you share more about your experience with Docker?`};return <section className="hr-card hr-ai-card"><div className="hr-ai-head"><span>✳</span><div><strong>SkillBridge AI</strong><small>Recruiter assistant</small></div><Badge type="success">BETA</Badge></div><div className="hr-ai-tabs">{states.map(s=><button className={s===assistant?'active':''} onClick={()=>setAssistant(s)} key={s}>{s}</button>)}</div><div className="hr-ai-body"><strong>{assistant==='Home'?'How can I help?':assistant==='Summary'?`${candidate.name} at a glance`:assistant==='Match'?'Explain this match':assistant==='Questions'?'Suggested interview questions':assistant==='Links'?'Helpful links':assistant==='Sources'?'Evidence sources':'Draft a candidate message'}</strong><p>{body[assistant]}</p>{assistant==='Draft'&&<textarea defaultValue={body.Draft}/>}</div><div className="hr-ai-prompt"><span>✧</span><input placeholder="Ask about this candidate..."/><button>↑</button></div><small className="hr-ai-foot">AI suggestions can be inaccurate. Review before use.</small></section>}
function Upload({label,detail,file,setFile}){return <label className="hr-upload"><span className="hr-upload-icon">⇧</span><span><strong>{label}</strong><small>{file||detail}</small></span><span className="hr-button secondary">{file?'Change file':'Choose file'}</span><input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={e=>setFile(e.target.files?.[0]?.name||'')}/></label>}
export default function HrWorkspace(){
const loc=useLocation(),navigate=useNavigate(),[tab,setTab]=useState('All'),[search,setSearch]=useState(''),[selected,setSelected]=useState('Aina Rahman'),[selectedRole,setSelectedRole]=useState('Junior Software Developer'),[experience,setExperience]=useState('Not required'),[assistant,setAssistant]=useState('Home'),[assistantOpen,setAssistantOpen]=useState(false),[notice,setNotice]=useState(''),[companyFile,setCompanyFile]=useState(''),[authorityFile,setAuthorityFile]=useState(''),[shortlistedNames,setShortlistedNames]=useState(['Daniel Tan','Farah Lee']),[vacancyFilter,setVacancyFilter]=useState('All statuses'),[vacancySelectorOpen,setVacancySelectorOpen]=useState(false),[vacancySearch,setVacancySearch]=useState('')
const page=loc.pathname.replace(/^\/hr\/?/,'')||'dashboard',candidate=candidates.find(c=>c.name===selected&&c.role===selectedRole)||candidates.find(c=>c.name===selected)||candidates[2]
const filtered=useMemo(()=>candidates.filter(c=>(tab==='All'||c.state===tab)&&`${c.name} ${c.role} ${c.skills}`.toLowerCase().includes(search.toLowerCase())),[tab,search])
const go=r=>navigate(`/hr/${r}`),flash=m=>{setNotice(m);
window.setTimeout(()=>setNotice(''),2600)},active=r=>r===page||(r==='applicants/all'&&page.startsWith('applicants'))||(r==='applicants'&&(page.startsWith('applicants')||page==='shortlisted'))||(r==='vacancy/new'&&page.startsWith('vacancy'))||(r==='verification/1'&&page.startsWith('verification'))
const sidebarItems=page.startsWith('verification')?[['dashboard','Recruiter dashboard','home'],['vacancies','Vacancies','briefcase'],['applicants','Applicants','person'],['verification/1','Company verification','building']]:nav
const sidebar=<aside className="hr-sidebar">
<Link className="hr-brand" to="/hr/dashboard">
  <img src="/admin-icons/logo-mark.svg" alt=""/>
  <span>SkillBridge AI</span>
</Link>
<div className="hr-nav-label">HR / RECRUITER</div>
<nav className={page.startsWith('verification')?'hr-verification-nav':''}>{sidebarItems.map(([to,label,icon])=>
  <button key={to} className={`hr-nav-item ${active(to)?'active':''}`} onClick={()=>go(to)}>
    <span className={`hr-nav-icon ${icon}`} aria-hidden="true">
      <SideIcon type={icon}/>
    </span>{label}</button>)}</nav>
    <section className="hr-demo">
      <div className="hr-nav-label">CURRENT LOGIN</div>
      <div className="hr-demo-name">Maya Lim</div>
      <button className="hr-signout" onClick={()=>navigate('/login')}>Sign out <span>→</span>
      </button>
    </section>
  </aside>
  function vacancyPicker(value){const options=[{name:'All vacancies',detail:'Applications across every vacancy',route:'applicants/all'},{name:'Junior Software Developer',detail:'Melaka · Published · 12 applications',route:'applicants'},{name:'Graduate QA Analyst',detail:'Kuala Lumpur · Published · 6 applications',route:'applicants/graduate'}],matches=options.filter(x=>(x.name+' '+x.detail).toLowerCase().includes(vacancySearch.toLowerCase()));
  return <>
  <button type="button" className="hr-vacancy-picker-trigger" onClick={()=>{setVacancySearch('');
    setVacancySelectorOpen(true)}}>{value}<span aria-hidden="true">⌄</span>
  </button>{vacancySelectorOpen&&<div className="hr-vacancy-picker-overlay" onClick={()=>setVacancySelectorOpen(false)}>
  <section className="hr-vacancy-picker-dialog" role="dialog" aria-modal="true" aria-label="Choose vacancy" onClick={e=>e.stopPropagation()}>
    <h2>Choose vacancy</h2>
    <input autoFocus className="hr-vacancy-picker-search" placeholder="Search by job title or location" value={vacancySearch} onChange={e=>setVacancySearch(e.target.value)}/>
    <div className="hr-vacancy-picker-results">{matches.length?matches.map(x=>
      <button key={x.name} onClick={()=>{setVacancySelectorOpen(false);go(x.route)}}>
        <strong>{x.name}</strong>
        <span>{x.detail}</span>
      </button>):<div className="hr-vacancy-picker-empty">
      <strong>No vacancies found</strong>
      <span>Try another job title or location, or clear your search.</span>
    </div>}</div>
    <button className="hr-vacancy-picker-action" onClick={()=>setVacancySelectorOpen(false)}>Cancel</button>{vacancySearch&&<button className="hr-vacancy-picker-action" onClick={()=>setVacancySearch('')}>Clear search</button>}</section>
  </div>}</>} function dashboard(){return <>
  <div className="hr-dashboard-context">
    <span>{page.startsWith('verification')?'HR / RECRUITER　·　Maya Lim':'HR / RECRUITER'}</span>
    <span>{page.startsWith('verification')?'':(page.startsWith('applicants')||page==='evidence')?'Maya Lim　·　Straits Digital':'Maya Lim　·　HR / RECRUITER'}</span>
  </div>
  <header className="hr-dashboard-heading">
    <div>
      <h1>Recruitment overview</h1>
      <p>Straits Digital · Track open roles and applications awaiting review.</p>
    </div>
    <Button onClick={()=>go('vacancy/new')}>Create vacancy <span>→</span>
    </Button>
  </header>
  <div className="hr-dashboard-metrics">{[['Published vacancies','2','Manage vacancies','vacancies'],['Applications received','18','Review applicants','applicants'],['Shortlisted','4','View applicant stages','shortlisted']].map(([label,value,link,to])=>
    <button className="hr-dashboard-metric" key={label} onClick={()=>go(to)}>
      <span>{label}</span>
      <strong>{value}</strong>
      <b>{link} <i>→</i>
      </b>
    </button>)}</div>
    <div className="hr-dashboard-panels">
      <section className="hr-card hr-pipeline-card">
        <div className="hr-eyebrow">YOUR HIRING PIPELINE</div>
        <h2>Your published vacancies</h2>
        <p className="hr-panel-subtitle">Prioritise applicant review for your open roles.</p>
        <button className="hr-pipeline-row" onClick={()=>go('applicants')}>
          <span>
            <strong>Junior Software Developer</strong>
            <small>Melaka · Published</small>
          </span>
          <b>12 applicants</b>
        </button>
        <button className="hr-pipeline-row" onClick={()=>go('applicants/graduate')}>
          <span>
            <strong>Graduate QA Analyst</strong>
            <small>Kuala Lumpur · Published</small>
          </span>
          <b>6 applicants</b>
        </button>
        <Button onClick={()=>go('applicants')}>Review applicants <span>→</span>
        </Button>
      </section>
      <section className="hr-card hr-snapshot-card">
        <h2>Applicant snapshot</h2>
        <p>Junior Software Developer · Highest match first</p>{[['Daniel Tan','In review','91%','blue'],['Farah Lee','Submitted','76%','pink'],['Aina Rahman','In review','74%','mint']].map(([name,state,score,color])=>
        <button className="hr-snapshot-row" key={name} onClick={()=>{setSelected(name);setSelectedRole('Junior Software Developer');go('applicants/review')}}>
          <span>
            <strong>{name}</strong>
            <small>{state}</small>
          </span>
          <b>{score}</b>
        </button>)}<small className="hr-score-note">Illustrative scores · Recalculate all with v1 before ranking. Your hiring team makes the final decision.</small>
      </section>
    </div>
    <button className="hr-draft-banner" onClick={()=>go('vacancy/new')}>
      <span>
        <strong>Continue your vacancy draft</strong>
        <small>Junior Software Developer · Selangor · Draft</small>
        <em>Review the role details and requirements before publishing.</em>
      </span>
      <b>▣　Manage vacancies <i>→</i>
      </b>
    </button>
  </>}
  function vacancyList(){return <>
  <header className="hr-page-title">
    <h1>Manage vacancies</h1>
    <p>Straits Digital · Manage your roles, requirements and applications.</p>
  </header>
  <div className="hr-vacancy-toolbar">
    <div>
      <h2>Your vacancies</h2>
      <p>2 published · 1 draft</p>
    </div>
    <Button onClick={()=>go('vacancy/new')}>Create vacancy</Button>
  </div>
  <div className="hr-vacancy-search-row">
    <label className="hr-vacancy-field">
      <span>Search vacancies</span>
      <input placeholder="Search by job title or location" value={search} onChange={e=>setSearch(e.target.value)}/>
    </label>
    <label className="hr-vacancy-field">
      <span>Vacancy status</span>
      <select value={vacancyFilter} onChange={e=>setVacancyFilter(e.target.value)}>
        <option>All statuses</option>
        <option>Published</option>
        <option>Draft</option>
      </select>
    </label>
  </div>
  <section className="hr-card hr-vacancies-list">
    <div className="hr-vacancies-head">
      <strong>ROLE / LOCATION</strong>
      <strong>STATUS</strong>
      <strong>APPLICATIONS</strong>
      <strong>ACTIONS</strong>
    </div>{vacancies.filter(v=>(v.title.toLowerCase().includes(search.toLowerCase())||v.place.toLowerCase().includes(search.toLowerCase()))&&(vacancyFilter==='All statuses'||v.status===vacancyFilter)).map((v,i)=>
    <div className="hr-vacancy-row" key={v.title+i}>
      <div className="hr-vacancy-role">
        <strong>{v.title}</strong>
        <span>{v.place} · {v.type}</span>
        <small>{v.status==='Draft'?'Complete requirements before publishing':`Closing ${v.closing}`}</small>
      </div>
      <strong className="hr-vacancy-status">{v.status}</strong>
      <strong className="hr-vacancy-apps">{v.status==='Draft'?'Not published':`${v.count} applicants`}</strong>
      <div className="hr-vacancy-actions">{v.status==='Draft'?<button onClick={()=>go('vacancy/new')}>Continue draft</button>:<>
        <button onClick={()=>go(i===1?'vacancy/edit/graduate':'vacancy/edit')}>Edit vacancy</button>
        <button onClick={()=>go(i===1?'applicants/graduate':'applicants')}>View applicants</button>
      </>}</div>
    </div>)}</section>
    <aside className="hr-vacancy-guidance">
      <h2>Clear requirements lead to better matches</h2>
      <p>Keep responsibilities separate from skills, education and experience requirements. Your company must be verified before publishing.</p>
    </aside>
  </>}
  function vacancyEditor(){const editing=page.includes("edit"),graduate=page.includes("graduate"),title=graduate?"Graduate QA Analyst":"Junior Software Developer",category=graduate?"Quality assurance":"Software development",location=graduate?"Kuala Lumpur, Malaysia":editing?"Melaka, Malaysia":"Selangor, Malaysia",description=graduate?"Execute test cases and document defects.\nSupport regression testing for web applications.\nCollaborate with developers to verify fixes.":"Maintain internal Java applications.\nWrite and maintain automated tests.\nCollaborate with the team to diagnose and fix defects.";
  return <>
  <header className="hr-page-title">
    <h1>{editing ? "Edit vacancy" : "Create vacancy"}</h1>
    <p>{editing ? title+" · Update the information applicants use to assess their fit." : "Prepare vacancy details and requirements before publishing."}</p>
  </header>
  <div className="hr-editor-layout hr-editor-figma">
    <div className="hr-editor-main">
      <section className="hr-card hr-form-card">
        <h2 className="hr-editor-section-title">01　Role details</h2>
        <div className="hr-form-grid">
          <Field label="Job title *" value={title}/>
          <Field label="Job category *" value={category}/>
          <Field label="Location *" value={location}/>
          <label className="hr-field">
            <span>Employment type *</span>
            <select defaultValue="Full-time">
              <option>Full-time</option>
              <option>Part-time</option>
              <option>Contract</option>
              <option>Internship</option>
            </select>
          </label>
          <Field label="Minimum monthly salary (RM)" value="3,200"/>
          <Field label="Maximum monthly salary (RM)" value="4,200"/>
          <Field label="Career level *" value="Junior"/>
          <Field label="Closing date *" value="30 Nov 2026"/>
        </div>
      </section>
      <section className="hr-card hr-form-card">
        <h2 className="hr-editor-section-title">02　What will this person do?</h2>
        <label className="hr-field">
          <span>Job description / responsibilities *</span>
          <textarea defaultValue={description}/>
        </label>
      </section>
      <section className="hr-card hr-form-card">
        <h2 className="hr-editor-section-title">03　Education requirements</h2>
        <Field label="Qualification requirement *" value="Bachelor’s degree in IT, Computer Science or equivalent."/>
      </section>
      <section className="hr-card hr-form-card">
        <h2 className="hr-editor-section-title">04　Experience requirements</h2>
        <div className="hr-field">
          <span>Experience policy</span>
          <div className="hr-choice-row">{['Not required','Preferred','Required'].map(x=>
            <button key={x} className={experience===x?'chosen':''} onClick={()=>setExperience(x)}>
              <i>{experience===x?'●':'○'}</i>
              <strong>{x}</strong>
            </button>)}</div>
          </div>{experience==='Not required'?<div className="hr-info-box">No experience required</div>:<div className="hr-form-grid">
          <Field label="Minimum relevant experience (months)" value="Not applicable"/>
          <label className="hr-field">
            <span>Count relevant internships?</span>
            <select>
              <option>Yes</option>
              <option>No</option>
            </select>
          </label>
        </div>}<label className="hr-field">
        <span>Relevant experience description</span>
        <textarea defaultValue={editing?"Experience developing and testing Java applications.":""}/>
      </label>{editing&&<small className="hr-experience-note">Fresh graduates can apply. Work experience is not used as a requirement for this vacancy.</small>}</section>
      <section className="hr-card hr-form-card">
        <h2 className="hr-editor-section-title">05　Required skills</h2>
        <p>Set a proficiency level and indicate whether each skill is mandatory.</p>{[['SQL','Intermediate'],['Git','Intermediate'],['Docker','Intermediate'],['Unit testing','Intermediate']].map(([name,level])=>
        <div className="hr-skill-edit" key={name}>
          <div>
            <strong>{name}</strong>
          </div>
          <span>{level}</span>
          <label>
            <input type="checkbox" defaultChecked/> Mandatory</label>
            </div>)}<button className="hr-add-skill" onClick={()=>flash('Skill requirement added.')}>＋ Add skill</button>
          </section>
          <div className="hr-editor-submit">{editing?<>
            <Button onClick={()=>flash('Vacancy changes saved.')}>Save changes</Button>
            <Button kind="secondary" onClick={()=>go('vacancies')}>Cancel</Button>
          </>:<>
          <Button onClick={()=>flash('Vacancy published successfully.')}>Publish vacancy　→</Button>
          <Button kind="secondary" onClick={()=>flash('Draft saved.')}>Save as draft</Button>
        </>}</div>
      </div>
      <aside className="hr-editor-aside">
        <section className="hr-card hr-draft-note">
          <h2>{editing ? "Published vacancy" : "Vacancy draft"}</h2>
          <strong>Straits Digital</strong>
          <b>Company verified</b>
          <p>Applicants compare their skills, education and relevant experience against the requirements you set.</p>
          <strong>Career level is a label</strong>
          <small>“Junior” does not automatically require work experience. Set the experience policy separately.</small>
          <button onClick={()=>go('verification/6')}>Verification details</button>
        </section>
      </aside>
    </div>
  </>}
  function allApplicants(){const allRows=[{name:'Daniel Tan',role:'Junior Software Developer',state:'In review'},{name:'Farah Lee',role:'Junior Software Developer',state:'Submitted'},{name:'Aina Rahman',role:'Junior Software Developer',state:'In review'},{name:'Aina Rahman',role:'Graduate QA Analyst',state:'Submitted'}],rows=allRows.filter(r=>(tab==='All'||r.state===tab)&&(r.name+' '+r.role+' '+r.state).toLowerCase().includes(search.toLowerCase()));
  return <>
  <header className="hr-page-title hr-applicants-title hr-all-applicants-title">
    <h1>All applicants</h1>
    <p>18 applications across 2 vacancies · Showing 4 sample records</p>
  </header>
  <section className="hr-card hr-applicant-vacancy">
    <label>
      <span>Vacancy</span>{vacancyPicker('All vacancies')}</label>
    </section>
    <section className="hr-card hr-stage-card hr-all-stage-card">
      <strong>Application stage · Counts for the sample records shown</strong>
      <div className="hr-stage-tabs">{[['All',4],['Submitted',2],['In review',2],['Shortlisted',0],['Rejected',0]].map(([x,n])=>
        <button className={tab===x?'selected':''} onClick={()=>setTab(x)} key={x}>{x} ({n})</button>)}</div>
      </section>
      <section className="hr-card hr-all-applications">
        <div className="hr-all-applications-head">
          <strong>APPLICANT</strong>
          <strong>VACANCY</strong>
          <strong>APPLICATION STATUS</strong>
          <strong>ACTION</strong>
        </div>{rows.map((r,i)=>
        <div className="hr-all-applications-row" key={r.name+r.role+i}>
          <strong>{r.name}</strong>
          <span>{r.role}</span>
          <span>{r.state}</span>
          <button onClick={()=>{setSelected(r.name);setSelectedRole(r.role);go('applicants/review')}}>View applicant details</button>
        </div>)}{!rows.length&&<div className="hr-empty">No applicants in this stage.</div>}</section>
        <aside className="hr-application-guidance">
          <h2>One row represents one application</h2>
          <p>A person can apply for more than one vacancy. Select a vacancy to compare candidates against the same requirements and match criteria.</p>
        </aside>
      </>} function applicants(){const graduate=page.includes('graduate'),all=page.includes('all'),after=page.includes('after-shortlist'),role=graduate?'Graduate QA Analyst':all?'All vacancies':'Junior Software Developer',rows=filtered.filter(c=>all||c.role===role).filter(c=>tab==='All'||(after&&c.name==='Aina Rahman'?'Shortlisted':c.state)===tab);
      return <>
      <header className="hr-page-title hr-applicants-title">
        <h1>Applicants · {role}</h1>
        <p>{role} · {graduate?'6':'12'} applicants · Showing {rows.length} sample records</p>
      </header>
      <section className="hr-card hr-applicant-vacancy">
        <label>
          <span>Vacancy</span>{vacancyPicker(all?'All vacancies':graduate?'Graduate QA Analyst · Kuala Lumpur':'Junior Software Developer · Melaka')}</label>
        </section>
        <section className="hr-card hr-stage-card">
          <strong>Application stage · Counts for the sample records shown</strong>
          <div className="hr-stage-tabs">{[['All',3],['Submitted',1],['In review',after?1:2],['Shortlisted',after?1:0],['Rejected',0]].map(([x,n])=>
            <button className={tab===x?'selected':''} onClick={()=>setTab(x)} key={x}>{x} ({n})</button>)}</div>
          </section>
          <section className="hr-card hr-screening-card">
            <h2>Screen against this vacancy</h2>
            <p>Skills: Java, SQL, Git, Docker and unit testing · Intermediate<br/>Education: IT degree or equivalent · Experience: No experience required;
              internships accepted.</p>
            </section>
            <div className="hr-applicant-note">Documented match helps prioritise review. Unknown evidence needs checking;
              experience is not scored for this vacancy.</div>
              <section className="hr-applicant-table">
                <div className="hr-applicant-table-head">
                  <span>Applicant</span>
                  <span>Skills evidence</span>
                  <span>Education</span>
                  <span>Experience</span>
                  <span>Match / stage</span>
                  <span>Action</span>
                </div>{rows.map((c,i)=>
                <div className="hr-applicant-row" key={c.name+c.role+i}>
                  <strong>{c.name}</strong>
                  <span>{c.name==='Aina Rahman'?'3 met · 1 partial · 1 not evidenced':c.skills.replaceAll(' · ',', ')}</span>
                  <span>{c.name==='Aina Rahman'?'IT degree · Meets':'Review qualification'}</span>
                  <span>{c.name==='Aina Rahman'?<>IT Intern<br/>Not scored</>:'Not scored'}</span>
                  <span>{c.score}% · {after&&c.name==='Aina Rahman'?'Shortlisted':c.state}</span>
                  <button onClick={()=>{setSelected(c.name);setSelectedRole(c.role);go('applicants/review')}}>View applicant details</button>
                </div>)}{!rows.length&&<div className="hr-empty">No applicants in this stage.</div>}</section>
                <p className="hr-applicant-disclaimer">Illustrative scores · Proposed v1. Compare the same vacancy and scoring version. The hiring team makes the decision.</p>
                <Button kind="secondary" onClick={()=>go('applicants/all')}>All applicants</Button>
              </>}
              function review(){return <>
              <header className="hr-page-title hr-candidate-title">
                <h1>{candidate.name}</h1>
                <p>{candidate.role}　·　{page.includes('shortlisted-review')?'Shortlisted':'In review'}　·　Applied 12 Oct 2026</p>
              </header>
              <section className="hr-card hr-applied-card">
                <div>
                  <small>Applied vacancy</small>
                  <h2>{candidate.role} · Straits Digital</h2>
                  <p>Melaka · Full-time · RM 3,200–4,200/month</p>
                  <span>IT degree or equivalent · No experience required</span>
                </div>
                <div>
                  <strong>Submitted resume & profile</strong>
                  <p>Education and skills evidence available below.</p>
                  <span>Resume file: unavailable in sample</span>
                </div>
              </section>
              <div className="hr-candidate-compare">
                <section className="hr-card hr-match-summary">
                  <div className="hr-eyebrow">DOCUMENTED MATCH</div>
                  <strong className="hr-big-score">{candidate.score}%</strong>
                  <b>Provisional · Proposed v1</b>
                  <p>55.5 / 75 scored points</p>
                  <small>Experience excluded: no experience required.</small>
                  <div className="hr-match-missing">
                    <strong>Docker evidence is missing</strong>
                    <span>17% of scored weight unknown. Possible range: 74–91%.</span>
                  </div>
                  <small>Requirement coverage, not hiring probability. The recruiter makes the decision.</small>
                </section>
                <section className="hr-card hr-compare-card">
                  <h2>How the applicant compares</h2>
                  <div className="hr-compare-section">
                    <div>
                      <h3>Skills & proficiency</h3>
                      <p>Required: Java, SQL, Git, Docker and unit testing · Intermediate</p>
                      <span>Profile: Java, SQL and Git · Unit testing partial</span>
                      <small>3 met · 1 partial · 1 not evidenced</small>
                    </div>
                    <b>45.5 / 65 points</b>
                  </div>
                  <div className="hr-compare-section">
                    <div>
                      <h3>Education & credentials</h3>
                      <p>Required: IT degree or equivalent</p>
                      <span>Bachelor of Information Technology · UTeM</span>
                      <small>Meets the stated requirement</small>
                    </div>
                    <b>10 / 10 points</b>
                  </div>
                  <div className="hr-compare-section">
                    <div>
                      <h3>Relevant experience</h3>
                      <p>No experience required · Internships accepted</p>
                      <span>IT Intern · Feb–Jul 2026</span>
                      <small>Experience does not reduce this vacancy’s match score</small>
                    </div>
                    <b>Not scored</b>
                  </div>
                </section>
              </div>
              <section className="hr-card hr-review-evidence">
                <h2>Supporting evidence</h2>
                <p>Evidence from the applicant’s profile and submitted links.</p>
                <div className="hr-evidence-item">
                  <span>▧</span>
                  <div>
                    <strong>Campus equipment booking portal</strong>
                    <small>Academic project · Java, MySQL</small>
                    <p>Built a booking portal with authentication and an equipment inventory.</p>
                  </div>
                  <Badge type="success">PROJECT</Badge>
                </div>
                <div className="hr-evidence-item">
                  <span>▧</span>
                  <div>
                    <strong>IT Intern</strong>
                    <small>Melaka Tech Solutions · Feb–Jul 2026</small>
                    <p>Testing and internal application updates.</p>
                  </div>
                  <Badge>EXPERIENCE</Badge>
                </div>
                <div className="hr-review-actions">
                  <Button onClick={()=>go('applicants/shortlist')}>Shortlist applicant</Button>
                  <Button kind="secondary" onClick={()=>go('applicants/reject')}>Reject applicant</Button>
                  <button className="hr-text-link" onClick={()=>go('evidence')}>View supporting evidence →</button>
                </div>
              </section>
              <button className="hr-ai-launcher" onClick={()=>setAssistantOpen(!assistantOpen)}>
                <span>Applicant AI Assistant</span>
                <i>☏</i>
              </button>{assistantOpen&&<div className="hr-ai-drawer">
              <button className="hr-ai-close" onClick={()=>setAssistantOpen(false)}>×</button>
              <AiCard assistant={assistant} setAssistant={setAssistant} candidate={candidate}/>
            </div>}</>}
            function decision(reject=false){return <div className="hr-centered-wrap">
            <section className="hr-card hr-decision-card">
              <div className={`hr-decision-icon ${reject?'red':'green'}`}>{reject?'×':'✓'}</div>
              <Badge type={reject?'rejected':'success'}>{reject?'DECLINE APPLICATION':'SHORTLIST CANDIDATE'}</Badge>
              <h1>{reject?`Are you sure you want to decline ${candidate.name}?`:`Move ${candidate.name} to your shortlist?`}</h1>
              <p>{reject?'This action updates the application status. Add an optional reason for your records.':'This candidate will be marked as shortlisted for Junior Software Developer. You can update your decision later.'}</p>
              <div className="hr-decision-person">
                <span className={`hr-candidate-avatar ${candidate.color}`}>{candidate.initials}</span>
                <span>
                  <strong>{candidate.name}</strong>
                  <small>{candidate.role} · {candidate.score}% match</small>
                </span>
              </div>{reject&&<label className="hr-field">
              <span>Reason <small>Optional</small>
              </span>
              <textarea placeholder="Add a private note..."/>
            </label>}<Button kind={reject?'danger':''} onClick={()=>reject?(go('applicants'),flash('Application declined.')):(setShortlistedNames(names=>names.includes(candidate.name)?names:[...names,candidate.name]),go('shortlisted'),flash(`${candidate.name} added to shortlist.`))}>{reject?'Confirm decline':'Confirm shortlist　→'}</Button>
            <button className="hr-text-link" onClick={()=>go('applicants/review')}>Cancel and return to review</button>
          </section>
        </div>}
        function shortlisted(){return <>
        <header className="hr-page-title hr-status-page-title">
          <h1>Application status updated</h1>
          <p>{candidate.role} · Straits Digital</p>
        </header>
        <section className="hr-card hr-status-updated">
          <span className="hr-status-check">✓</span>
          <strong>Candidate shortlisted</strong>
          <p>{candidate.name}’s application is now shortlisted for {candidate.role}.</p>
        </section>
        <Button onClick={()=>go('applicants/after-shortlist')}>Back to applicants <span>→</span>
        </Button>
      </>}
      function company(){return <>
      <header className="hr-page-title">
        <h1>Company profile</h1>
        <p>Manage the company information job seekers see on your vacancies.</p>
      </header>
      <div className="hr-company-layout">
        <div className="hr-company-form-column">
          <section className="hr-card hr-company-public">
            <h2>Public company information</h2>
            <Field label="Company display name" value="Straits Digital"/>
            <Field label="Company website" value="https://example.com"/>
            <Field label="Company address" value="Melaka, Malaysia"/>
            <Field label="About the company" value="Software and digital services for local businesses."/>
            <small>This information helps applicants understand your company before applying.</small>
          </section>
          <section className="hr-card hr-company-recruiter">
            <h2>Recruiter information</h2>
            <div className="hr-form-grid">
              <Field label="Recruiter" value="Maya Lim"/>
              <Field label="Job position" value="Talent Acquisition Executive"/>
            </div>
            <small>Your role identifies you as the company representative.</small>
          </section>
        </div>
        <aside className="hr-card hr-company-verification">
          <h2>Company verification</h2>
          <strong>Verified</strong>
          <p>Your company has been approved to publish vacancies and review applicants.</p>
          <button onClick={()=>go('verification/6')}>View verification</button>
          <h3>Updating registered details?</h3>
          <p>Use the verification flow to submit changes to your registered company name, registration number or supporting evidence.</p>
          <dl>
            <dt>Registered company</dt>
            <dd>Straits Digital Sdn. Bhd.</dd>
            <dt>SSM registration number</dt>
            <dd>202601012345 · Sample</dd>
          </dl>
        </aside>
      </div>
      <div className="hr-company-actions">
        <Button onClick={()=>flash('Company profile saved.')}>Save company profile</Button>
        <Button kind="secondary" onClick={()=>go('verification/6')}>Verification details</Button>
      </div>
    </>}
    function verification(){const n=Math.max(1,Math.min(8,Number(page.split('/')[1])||1)),setStep=x=>go(`verification/${x}`);
    const fileCard=(title,detail,file,setFile,disabled=false)=>
    <section className="hr-card hr-verification-doc">
      <strong>{title}</strong>
      <p>{detail}</p>
      <span>{file||'Maximum 5 MB · No file selected'}</span>
      <label className={`hr-doc-button ${disabled?'disabled':''}`}>{disabled?'Add company file first':file?'Change file':'Choose file'}<input type="file" accept=".pdf,.png,.jpg,.jpeg" disabled={disabled} onChange={e=>setFile(e.target.files?.[0]?.name||'')}/>
    </label>
  </section>;
  const summary=<div className="hr-verification-summary">
  <strong>Straits Digital Sdn. Bhd.</strong>
  <p>Registration: 202601012345 (sample)　·　Maya Lim, Talent Acquisition Executive<br/>Verification files are available only to authorised reviewers.</p>
</div>;
const submitTerms=<>
<p className="hr-submit-instruction">Attach your documents, then review your declaration before submitting.</p>
<p className="hr-submit-terms">By submitting, I agree to the Employer Terms. Read our Privacy Notice in Bahasa Melayu or English.</p>
</>;
return <div className="hr-verification-screen">{n===1&&<>
<header className="hr-page-title">
  <h1>Verify your company</h1>
  <p>Step 1 of 2 · Company details · Publishing unlocks after approval.</p>
</header>
<div className="hr-verify-fields">
  <Field label="Registered company name *" value="Straits Digital Sdn. Bhd."/>
  <Field label="SSM registration number *" value="202601012345 · Demo only"/>
  <Field label="Company address *" value="Melaka, Malaysia"/>
  <Field label="Company website (optional)" value="https://example.com"/>
  <Field label="Recruiter name *" value="Maya Lim"/>
  <Field label="Job position *" value="Talent Acquisition Executive"/>
  <Field label="Contact email *" value="maya@example.com"/>
  <Field label="Contact phone *" value="+60 12 345 6789"/>
</div>
<div className="hr-verification-alert">
  <strong>Company verification required</strong>
  <p>Your account is created. You can publish jobs and view applicants once an administrator approves your company.</p>
</div>
<Button onClick={()=>setStep(2)}>Continue to documents</Button>
</>}{n===2&&<>
<header className="hr-page-title">
  <h1>Submit verification</h1>
  <p>Step 2 of 2 · Documents and declaration</p>
</header>
<div className="hr-verification-docs">{fileCard('Company registration evidence','SSM company / business profile',companyFile||'ssm-company-profile-demo.pdf · PDF · 240 KB · Attached (sample)',setCompanyFile)}{fileCard('Authority to represent this company','Company authorisation letter',authorityFile||'hr-authorisation-demo.pdf · PDF · 180 KB · Attached (sample)',setAuthorityFile)}</div>{summary}<label className="hr-declaration">
<input type="checkbox"/> I am authorised to recruit for this company and confirm these details are accurate.</label>{submitTerms}<div className="hr-verify-actions">
  <Button onClick={()=>setStep(3)}>Submit for review</Button>
  <Button kind="secondary" onClick={()=>setStep(1)}>Back to details</Button>
</div>
</>}{n===3&&<>
<header className="hr-page-title">
  <h1>Verification submitted</h1>
  <p>Your company details are awaiting administrator review.</p>
</header>
<div className="hr-verification-alert status">
  <strong>◷　Awaiting review</strong>
  <p>Submitted 6 Nov 2026 · Reference EV-001<br/>Vacancy publishing and applicant access are locked until approval.</p>
</div>
<section className="hr-card hr-verification-info">
  <strong>Submission summary</strong>
  <p>Straits Digital Sdn. Bhd. · Registration 202601012345 (sample)<br/>Maya Lim · Talent Acquisition Executive · maya@example.com<br/>Company profile and authorisation letter attached.</p>
</section>
<section className="hr-card hr-verification-info">
  <strong>What happens next?</strong>
  <p>An administrator will check your company and authority to recruit. You will see the decision here. If more information is needed, we will explain what to update.</p>
</section>
<p className="hr-review-wait">No action is needed while we review your submission.</p>
</>}{n===4&&<>
<header className="hr-page-title">
  <h1>Update your verification</h1>
  <p>The administrator needs one correction before making a decision.</p>
</header>
<div className="hr-verification-alert status">
  <strong>!　Changes requested</strong>
  <p>The authorisation letter does not identify the HR representative. Please upload a letter naming Maya Lim and confirming permission to recruit.</p>
</div>
<section className="hr-card hr-verification-info">
  <strong>Submission EV-001</strong>
  <p>Straits Digital Sdn. Bhd. · Reviewed 6 Nov 2026<br/>Your company details have been retained. Publishing and applicant access remain locked.</p>
</section>
<Button onClick={()=>setStep(2)}>Update and resubmit</Button>
</>}{n===5&&<>
<header className="hr-page-title">
  <h1>Verification not approved</h1>
  <p>Review the reason below before requesting another review.</p>
</header>
<div className="hr-verification-alert status">
  <strong>×　Rejected</strong>
  <p>We could not match the submitted company registration number to the company name. Check the legal name and registration evidence before resubmitting.</p>
</div>
<section className="hr-card hr-verification-info">
  <strong>Your account remains available</strong>
  <p>You can correct company details and submit supporting evidence. You cannot publish vacancies or access applicants until approval.</p>
</section>
<Button onClick={()=>setStep(1)}>Correct company details</Button>
</>}{n===6&&<>
<header className="hr-page-title">
  <h1>Company details verified</h1>
  <p>Your recruiter workspace is ready.</p>
</header>
<div className="hr-verification-alert approved">
  <strong>✓　Approved</strong>
  <p>Straits Digital Sdn. Bhd. · Reviewed 6 Nov 2026<br/>Company details and representative authority checked. This does not endorse individual job advertisements.</p>
</div>
<section className="hr-card hr-verification-info">
  <strong>Start recruiting</strong>
  <p>You can now create vacancies and review applicants. Each listing must follow the Employer Terms and job-posting rules.</p>
</section>
<div className="hr-verify-actions">
  <Button onClick={()=>go('dashboard')}>Go to dashboard</Button>
  <Button kind="secondary" onClick={()=>go('vacancy/new')}>Create vacancy</Button>
</div>
</>}{n===7&&<>
<header className="hr-page-title">
  <h1>Submit verification</h1>
  <p>Step 2 of 2 · Documents and declaration</p>
</header>
<div className="hr-verification-docs">{fileCard('Company registration evidence','Company / business profile · PDF, JPG or PNG',companyFile,setCompanyFile)}{fileCard('Authority to represent this company','Letter confirming authority to recruit · PDF, JPG or PNG',authorityFile,setAuthorityFile,true)}</div>{summary}{submitTerms}<div className="hr-verify-actions">
<Button kind="secondary" onClick={()=>setStep(2)}>Attach both documents</Button>
<Button kind="secondary" onClick={()=>setStep(1)}>Back to details</Button>
</div>
</>}{n===8&&<>
<header className="hr-page-title">
  <h1>Submit verification</h1>
  <p>Step 2 of 2 · Documents and declaration</p>
</header>
<div className="hr-verification-docs">{fileCard('Company registration evidence','SSM company / business profile',companyFile||'ssm-company-profile-demo.pdf · PDF · 240 KB · Attached (sample)',setCompanyFile)}{fileCard('Authority to represent this company','Letter confirming authority to recruit · PDF, JPG or PNG',authorityFile,setAuthorityFile)}</div>{summary}{submitTerms}<div className="hr-verify-actions">
<Button onClick={()=>setStep(2)}>Attach both documents</Button>
<Button kind="secondary" onClick={()=>setStep(1)}>Back to details</Button>
</div>
</>}</div>}
function evidence(){return <>
<header className="hr-page-title hr-evidence-page-title">
  <h1>Applicant evidence</h1>
  <p>{candidate.name} · Application for {candidate.role}</p>
</header>
<section className="hr-card hr-evidence-section">
  <h2>Education & credentials</h2>
  <p>Vacancy requirement: IT degree or equivalent<br/>Applicant record: Bachelor of Information Technology · UTeM<br/>Assessment: Meets the stated requirement based on the supplied profile.</p>
</section>
<section className="hr-card hr-evidence-section">
  <h2>Relevant experience</h2>
  <p>Vacancy requirement: No experience required;
    internships accepted<br/>Applicant record: IT Intern · Feb–Jul 2026<br/>Experience is excluded from the score. Confirm the internship duties during screening.</p>
  </section>
  <section className="hr-card hr-evidence-section">
    <h2>Project and skills evidence</h2>
    <p>Campus equipment booking portal · Java and MySQL<br/>Profile skills: Java, SQL and Git;
      unit testing is partial. Docker evidence is not provided.<br/>Ask for examples where evidence is incomplete;
      do not assume an unlisted skill is absent.</p>
    </section>
    <section className="hr-evidence-practical">
      <h2>Practical fit · Not included in the score</h2>
      <p>Location: Melaka · Same city<br/>Salary preference: Not provided · Vacancy: RM 3,200–4,200/month<br/>Employment: Full-time · Work mode: Not stated by employer</p>
    </section>
    <Button onClick={()=>go('applicants/review')}>Back to candidate review</Button>
  </>}
  let content=page==='dashboard'?dashboard():page==='vacancies'?vacancyList():page.startsWith('vacancy/new')||page.startsWith('vacancy/edit')?vacancyEditor():page==='applicants/all'?allApplicants():(page==='applicants'||page==='applicants/graduate'||page==='applicants/after-shortlist')?applicants():(page==='applicants/review'||page==='applicants/shortlisted-review')?review():page==='applicants/shortlist'?decision():page==='applicants/reject'?decision(true):page==='shortlisted'?shortlisted():page==='company'?company():page.startsWith('verification')?verification():page==='evidence'?evidence():dashboard()
  return <div className="hr-shell">{sidebar}<main className="hr-main">
  <div className={`hr-content ${page==='dashboard'?'hr-dashboard-content':''}`}>{page!=='dashboard'&&<div className="hr-dashboard-context">
    <span>{page.startsWith('verification')?'HR / RECRUITER　·　Maya Lim':'HR / RECRUITER'}</span>
    <span>{page.startsWith('verification')?'':(page.startsWith('applicants')||page==='evidence')?'Maya Lim　·　Straits Digital':'Maya Lim　·　HR / RECRUITER'}</span>
  </div>}{content}</div>
<Footer />
</main>{notice&&<div className="hr-toast">✓　{notice}</div>}</div>
}
