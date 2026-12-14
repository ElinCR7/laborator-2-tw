import { useEffect, useState } from 'react'
import { getStatistici } from '../api/statistici.js'

export default function PanouStatistici() {
  const [prag, setPrag] = useState('3')
  const [tara, setTara] = useState('')
  const [date, setDate] = useState(null)
  const [eroare, setEroare] = useState(null)

  useEffect(() => {
    let activ = true

    async function incarca() {
      try {
        const rezultat = await getStatistici(prag, tara.trim())
        if (activ) {
          setDate(rezultat)
          setEroare(null)
        }
      } catch (err) {
        if (activ) {
          setEroare(err.message)
        }
      }
    }

    incarca()
    return () => {
      activ = false
    }
  }, [prag, tara])

  return (
    <section className="panou">
      <h2>Statistici</h2>
      <div className="panou-filtre">
        <label>
          Cel puțin{' '}
          <input
            type="number"
            min="1"
            value={prag}
            onChange={(e) => setPrag(e.target.value)}
          />{' '}
          zile
        </label>
        <label>
          Țara{' '}
          <input
            type="text"
            placeholder="toate"
            value={tara}
            onChange={(e) => setTara(e.target.value)}
          />
        </label>
      </div>

      {eroare && <p className="stare eroare">Statistici indisponibile: {eroare}</p>}

      {!eroare && date && (
        <ul>
          <li>Destinații: {date.destinatii}</li>
          <li>Total zile: {date.zile}</li>
          <li>Media: {date.medie} zile</li>
        </ul>
      )}
    </section>
  )
}
