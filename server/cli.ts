import { museumDate } from '../shared/museum'
import { configure } from './config'

const { archive, artist, publisher } = configure()
try {
  const day = process.argv[2] || museumDate()
  if (day === '--status') {
    console.log({
      spentOrReservedLocally: archive.spend(),
      provider: (await artist?.balance()) ?? 'offline',
    })
  } else {
    const exhibit = await publisher.publish(day)
    console.log(
      exhibit
        ? [exhibit.id, exhibit.title, exhibit.source, exhibit.works.length + ' works'].join(' · ')
        : 'An edition is in progress or waiting for a retry.',
    )
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Publication failed')
  process.exitCode = 1
} finally {
  archive.close()
}
