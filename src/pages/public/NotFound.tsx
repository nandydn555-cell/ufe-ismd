import { useLocation } from 'react-router'
import { useLang } from '@/lib/i18n'
import { ButtonLink } from '@/components/ui/button'

export default function NotFound() {
  const { t } = useLang()
  const { pathname } = useLocation()
  const inApp = pathname.startsWith('/app')
  return (
    <div className="mx-auto max-w-md py-20 text-center">
      <p className="font-display text-[72px] leading-none text-line-2">404</p>
      <h1 className="mt-4 text-[20px] font-semibold text-ink">{t('Хуудас олдсонгүй', 'Page not found')}</h1>
      <p className="mt-2 text-[14.5px] text-muted">{t('Хаяг буруу эсвэл хуудас шилжсэн байж магадгүй.', 'The address may be wrong, or the page has moved.')}</p>
      <ButtonLink to={inApp ? '/app' : '/'} className="mt-6">
        {inApp ? t('Нүүр самбар', 'Dashboard') : t('Нүүр хуудас', 'Home')}
      </ButtonLink>
    </div>
  )
}
