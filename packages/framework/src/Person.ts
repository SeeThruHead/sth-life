import { Option, Schema } from "effect"

export const Person = Schema.String.check(Schema.isNonEmpty()).pipe(Schema.brand("Person"))

export type Person = typeof Person.Type

const passwordPrefix = "password|"

export const personOf = (app: string, subject: string): Person =>
  Person.make(subject.startsWith(passwordPrefix) ? `${app}/${subject}` : subject)

export const isShared = (person: Person): boolean => !person.includes(`/${passwordPrefix}`)

export const subjectFor = (app: string, person: Person): Option.Option<string> => {
  const local = `${app}/${passwordPrefix}`

  if (person.startsWith(local)) return Option.some(person.slice(app.length + 1))

  return isShared(person) ? Option.some(person) : Option.none()
}
