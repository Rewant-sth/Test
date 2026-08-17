import Image from 'next/image'

export function AuthorByline({
  name,
  role,
  avatarUrl,
}: {
  name: string
  role: string | null
  avatarUrl: string | null
}) {
  return (
    <div className="flex items-center gap-3">
      {avatarUrl ? (
        <Image
          src={avatarUrl}
          alt=""
          width={40}
          height={40}
          className="h-10 w-10 shrink-0 rounded-full object-cover"
        />
      ) : (
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-sm font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
          {name.slice(0, 1).toUpperCase()}
        </div>
      )}
      <div className="min-w-0 leading-tight">
        <p className="font-medium text-zinc-950 dark:text-zinc-50">{name}</p>
        {role && <p className="text-sm text-zinc-500 dark:text-zinc-400">{role}</p>}
      </div>
    </div>
  )
}
