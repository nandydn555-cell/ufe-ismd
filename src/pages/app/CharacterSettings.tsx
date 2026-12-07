import { useNavigate } from 'react-router'
import { useLang } from '@/lib/i18n'
import { saveCharacter } from '@/data/actions/profile'
import { useMe } from '@/hooks/data'
import { PageHeader } from '@/components/ui/misc'
import { useToast } from '@/components/ui/toast'
import { CharacterCreator } from '@/components/character/CharacterCreator'
import { BackLink } from '../shared'

export default function CharacterSettings() {
  const { t } = useLang()
  const me = useMe()
  const { run } = useToast()
  const navigate = useNavigate()
  return (
    <div>
      <BackLink to="/app/settings">{t('Тохиргоо', 'Settings')}</BackLink>
      <PageHeader title={t('Миний дүр', 'My character')} description={t('Өөрчлөлт нүүр хуудасны оюутны дүрст шууд харагдана.', 'Changes show up in the landing-page crowd right away.')} />
      <CharacterCreator
        initial={me.profile.character}
        nickname={me.profile.nickname}
        saveLabel={t('Хадгалах', 'Save')}
        onSave={async (config) => {
          const ok = await run(async () => {
            await saveCharacter(me, config)
            return true
          }, t('Дүр хадгалагдлаа', 'Character saved'))
          if (ok) navigate('/app/settings')
        }}
      />
    </div>
  )
}
