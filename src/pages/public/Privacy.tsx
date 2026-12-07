import { Link } from 'react-router'
import { useLang } from '@/lib/i18n'

/* Plain-language privacy notice that matches what the code actually does. */

export default function Privacy() {
  const { t, lang } = useLang()
  const sections: { mn: [string, string]; en: [string, string] }[] = [
    {
      mn: ['Бид юу хадгалдаг вэ', 'Нэр, их сургуулийн имэйл, курс, хөтөлбөр, nickname, таны бүтээсэн дүр, сонирхол, ур чадвар болон Hub дээр хийсэн үйлдлүүд (өргөдөл, нийтлэл, бүртгэл).'],
      en: ['What we store', 'Your name, university email, year, programme, nickname, the character you designed, interests, skills and what you do in the hub (applications, posts, registrations).'],
    },
    {
      mn: ['Нийтэд юу харагддаг вэ', 'Нүүр хуудасны оюутны дүрс дээр зөвхөн nickname болон дүр харагдана — бодит нэр хэзээ ч харагдахгүй. Курс, хөтөлбөр, ур чадварыг харуулах эсэхийг Тохиргоо хэсгээс та өөрөө сонгоно. Дүрсэнд харагдахаас бүрэн татгалзах боломжтой.'],
      en: ['What is public', 'The landing-page crowd shows only your nickname and character — never your real name. You choose in Settings whether your year, programme or skills are shown, and you can leave the crowd entirely.'],
    },
    {
      mn: ['Сэтгэл зүйн дэмжлэг', 'Нууц асуулт илгээхэд таны бүртгэлтэй холбоогүй хадгалагдана. Хариуг зөвхөн танд өгсөн хүлээн авах кодоор харна. Уулзалтын захиалгыг зөвхөн сэтгэл зүйч харна.'],
      en: ['Wellbeing', 'Anonymous questions are stored without any link to your account; you read the answer with the receipt code only you hold. Appointment bookings are visible to the counsellor only.'],
    },
    {
      mn: ['Байгууллагууд', 'Ажил олгогч таныг зөвхөн таны зөвшөөрлөөр хардаг: өргөдөл илгээсэн эсвэл Talent хүсэлтэд "Тийм" гэж хариулсан үед.'],
      en: ['Organisations', 'Employers see you only with your consent: when you apply, or when you answer “Yes” to a talent request.'],
    },
    {
      mn: ['Таны эрх', 'Тохиргоо хэсгээс өөрийн бүх өгөгдлийг JSON файлаар татах, бүртгэлээ устгах боломжтой. Устгахад таны нийтлэл "устгагдсан хэрэглэгч" болж, хувийн мэдээлэл арилна.'],
      en: ['Your rights', 'In Settings you can download all your data as JSON or delete your account. On deletion your posts are attributed to “deleted user” and personal details are erased.'],
    },
    {
      mn: ['Аюулгүй байдал', 'Нууц үгийг шифрлэн хадгална. Эрх (багш, админ гэх мэт)-ийг зөвхөн тэнхимийн админ олгох бөгөөд бүх эрхийн өөрчлөлт аудитын бүртгэлд хадгалагдана.'],
      en: ['Security', 'Passwords are stored hashed. Roles such as teacher or admin are granted only by the department administrator, and every role change is written to the audit log.'],
    },
  ]
  return (
    <article className="mx-auto max-w-2xl py-6">
      <h1 className="font-display text-[38px] leading-tight tracking-[-0.01em] text-ink">{t('Нууцлалын бодлого', 'Privacy')}</h1>
      <p className="mt-3 text-[15px] leading-7 text-muted">{t('ISMD Student Hub таны мэдээллийг хэрхэн ашигладаг тухай энгийн тайлбар.', 'A plain explanation of how ISMD Student Hub uses your information.')}</p>
      <div className="mt-8 grid gap-7">
        {sections.map((s) => {
          const [h, b] = lang === 'en' ? s.en : s.mn
          return (
            <section key={s.en[0]}>
              <h2 className="text-[17px] font-semibold text-ink">{h}</h2>
              <p className="mt-1.5 text-[15px] leading-7 text-ink-2">{b}</p>
            </section>
          )
        })}
      </div>
      <p className="mt-10 text-[14px] text-muted">
        {t('Асуулт байвал', 'Questions?')}{' '}
        <Link to="/app/tickets" className="font-semibold text-brand">{t('санал хүсэлт илгээнэ үү', 'send a request')}</Link>.
      </p>
    </article>
  )
}
