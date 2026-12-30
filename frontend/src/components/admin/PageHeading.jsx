export default function PageHeading({ title, subtitle, action }) {
  return (
    <header className={action ? 'adm-heading adm-heading--with-action' : 'adm-heading'}>
      <div className="adm-heading-copy">
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action}
    </header>
  )
}
