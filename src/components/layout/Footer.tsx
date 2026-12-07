import { useNavigate } from 'react-router'
import DoodleCrewFooter from '@/components/ui/doodle-crew-footer'
import { useLang } from '@/lib/i18n'
import { useAuth } from '@/data/auth'

/* The site footer: the Doodle Crew footer, dressed in ISMD navy, every link
   pointing at a real page of the hub. */
export function SiteFooter() {
  const { t } = useLang()
  const { userId } = useAuth()
  const navigate = useNavigate()
  return (
    <DoodleCrewFooter
      wordmark="ISMD"
      brand="ISMD Student Hub"
      blurb={t(
        'СЭЗИС-ийн Мэдээллийн системийн удирдлагын тэнхимийн оюутнуудын дижитал орчин.',
        'The digital home of UFE Information Systems Department students.',
      )}
      tagline={t('Нэг тэнхим. Нэг нийгэмлэг. Хязгааргүй боломж.', 'One department. One community. Endless possibilities.')}
      columns={[
        {
          title: t('Тэнхим', 'Department'),
          links: [
            { label: t('Тэнхимийн тухай', 'About'), href: '/about' },
            { label: t('Мэдээ мэдээлэл', 'News'), href: '/news' },
            { label: t('Клубууд', 'Clubs'), href: '/clubs' },
          ],
        },
        {
          title: t('Оюутанд', 'Students'),
          links: [
            { label: t('Боломжууд', 'Opportunities'), href: '/opportunities' },
            { label: 'Community', href: '/community' },
            { label: t('Гэрчилгээ шалгах', 'Verify a certificate'), href: '/verify' },
          ],
        },
      ]}
      actions={
        userId
          ? [{ label: t('Миний самбар', 'My dashboard'), href: '/app', icon: 'sparkle', variant: 'solid' }]
          : [
              { label: t('Нэвтрэх', 'Sign in'), href: '/login', icon: 'plane', variant: 'outline' },
              { label: t('Нэгдэх', 'Join'), href: '/join', icon: 'sparkle', variant: 'solid' },
            ]
      }
      crew={[
        { kind: 'yeti', letter: 0, seat: 'front', offset: -0.34, name: 'Батаа', says: t('Семинарт уулзъя!', 'See you at the seminar!') },
        { kind: 'bird', letter: 1, seat: 'top', offset: 0.02, name: 'Жиргээ', says: t('Шинэ зар гарлаа!', 'New notice is out!') },
        { kind: 'kid', letter: 2, seat: 'top', offset: -0.05, name: 'Номин', says: t('Хакатонд баг хайж байна уу?', 'Need a hackathon team?') },
        { kind: 'mushroom', letter: 3, seat: 'front', offset: 0.36, scale: 0.9, name: t('Ногоон найз', 'Green Friend'), says: t('Намайг услахаа мартаагүй биз? 🌱', "Don't forget to water me 🌱") },
      ]}
      doodles={['star', 'sparkle', 'heart', 'bolt', 'plane', 'spiral']}
      copyright={t('© 2026 СЭЗИС · Мэдээллийн системийн удирдлагын тэнхим', '© 2026 UFE · Information Systems Department')}
      legal={[{ label: t('Нууцлалын бодлого', 'Privacy'), href: '/privacy' }]}
      socials={[]}
      preset="night"
      palette={{ background: '#082452', ink: '#eaf3ff', accent: '#5b9dff' }}
      serifFamily='"Source Serif 4", Georgia, serif'
      height="680px"
      onNavigate={(href) => navigate(href)}
      backToTopLabel={t('Дээш буцах', 'Back to top')}
      navLabel={t('Хөл хэсгийн цэс', 'Footer')}
    />
  )
}
