import { BrowserRouter, Route, Routes, useSearchParams } from 'react-router'
import { Layout } from './components/Layout'
import { AiTeacher } from './modules/ai/AiTeacher'
import { CourseDetail } from './modules/courses/CourseDetail'
import { Courses } from './modules/courses/Courses'
import { Dashboard } from './modules/dashboard/Dashboard'
import { Exam } from './modules/exam/Exam'
import { Handwriting } from './modules/handwriting/Handwriting'
import { KanjiPractice } from './modules/handwriting/KanjiPractice'
import { Library } from './modules/library/Library'
import { Practice } from './modules/practice/Practice'
import { Review } from './modules/review/Review'
import { Settings } from './modules/settings/Settings'

const basename = import.meta.env.BASE_URL.replace(/\/$/, '')

export function App() {
  return (
    <BrowserRouter basename={basename || undefined}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="courses" element={<Courses />} />
          <Route path="courses/:id" element={<CourseDetail />} />
          <Route path="library" element={<Library />} />
          <Route path="practice" element={<Practice />} />
          <Route path="handwriting" element={<WritingRoute />} />
          <Route path="review" element={<Review />} />
          <Route path="exam" element={<Exam />} />
          <Route path="ai" element={<AiTeacher />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Dashboard />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

function WritingRoute() {
  const [params] = useSearchParams()
  return params.get('kanji') ? <KanjiPractice /> : <Handwriting />
}
