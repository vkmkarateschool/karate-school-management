import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

export default function PasswordInput({id, label, value, onChange, autoComplete, minLength, placeholder}) {
  const [visible, setVisible] = useState(false)

  return <div>
    <label htmlFor={id} className="label">{label}</label>
    <div className="relative mt-1">
      <input
        id={id}
        className="input pr-10"
        type={visible ? 'text' : 'password'}
        autoComplete={autoComplete}
        minLength={minLength}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        required
      />
      <button
        type="button"
        onClick={() => setVisible(current => !current)}
        className="absolute inset-y-0 right-2 grid place-items-center text-slate-500 hover:text-crimson"
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        title={visible ? 'Hide password' : 'Show password'}
      >
        {visible ? <EyeOff size={18}/> : <Eye size={18}/>}
      </button>
    </div>
  </div>
}
