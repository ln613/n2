import React from 'react'
import { compose, withProps, withState } from 'recompose'
import { connect } from '@ln613/state'
import actions from 'utils/actions'
import { withLoad, withLoadForce, withParams, withNewId } from '@ln613/compose'
import { tournamentSelector } from 'utils/selectors'
import { isEmpty, hasPlayedMatches } from 'utils'
import { withSuccess } from 'utils/ui'
import { Table } from '@ln613/ui/semantic'
import { withRouter } from 'react-router-dom'
import { Button } from 'semantic-ui-react'
import { sum, sortWith, descend } from 'ramda'

const teamName = x =>
  x.name ||
  x.players[0].firstName +
    ' ' +
    x.players[0].lastName +
    ' / ' +
    (x.players[1].firstName + ' ' + x.players[1].lastName)

const toRow = canSwap => x => ({
  id: x.id,
  name: teamName(x),
  'Combined Rating': sum(x.players.map(y => +y.tRating || +y.rating)),
  ...(canSwap ? { swap: '' } : {}),
  delete: '',
})

// Rows sorted by rating; the row index is the seeding position in the group.
const toRows = (p, teams) =>
  sortWith(
    [descend(x => x['Combined Rating'])],
    (teams || []).map(toRow(p.canSwap))
  )

// Teams can only be deleted before groups/schedules are generated from them.
const canDeleteTeams = t => !t.groups && isEmpty(t.schedules)

// Groups can be swapped until the first result is entered.
const canSwapTeams = t =>
  !!t.groups && !hasPlayedMatches(t) && !t.schedules.some(s => s.ko)

const confirmDelete = (p, row) => e => {
  e.stopPropagation() // the row itself links to the team edit page
  if (window.confirm(`Delete team "${row.name}"?`))
    p.deleteTournamentTeam({ id1: +p.id, id: row.id })
}

// Swap: 1st click selects a team, then only the teams with the same seed in
// the other groups keep their button; the 2nd click confirms the swap.
const swapTarget = (row, group, seed) => ({
  id: row.id,
  name: row.name,
  group,
  seed,
})

const isSwapFrom = (p, row) => p.swapFrom && p.swapFrom.id === row.id

const showSwap = (p, row, group, seed) =>
  !p.swapFrom ||
  isSwapFrom(p, row) ||
  (p.swapFrom.seed === seed && p.swapFrom.group !== group)

const onSwap = (p, row, group, seed) => e => {
  e.stopPropagation() // the row itself links to the team edit page
  if (!p.swapFrom) return p.setSwapFrom(swapTarget(row, group, seed))
  if (isSwapFrom(p, row)) return p.setSwapFrom(null)
  confirmSwap(p, swapTarget(row, group, seed))
}

const confirmSwap = (p, to) => {
  const from = p.swapFrom
  const ok = window.confirm(
    `Swap "${from.name}" (Group ${from.group}) with "${to.name}" (Group ${to.group})?`
  )
  if (ok) p.postSwapTeams({ id: +p.id, t1: from.id, t2: to.id })
  else p.setSwapFrom(null)
}

const swapButton = (p, row, group, seed) =>
  showSwap(p, row, group, seed) ? (
    <Button
      size="mini"
      icon="check"
      positive={isSwapFrom(p, row)}
      basic={!isSwapFrom(p, row)}
      title={
        p.swapFrom ? 'Swap with the selected team' : 'Select to swap groups'
      }
      disabled={p.isLoading}
      onClick={onSwap(p, row, group, seed)}
    />
  ) : null

const teamTable = (p, teams, group) => {
  const rows = toRows(p, teams)
  const seedOf = row => rows.findIndex(x => x.id === row.id)
  return (
    <Table name="teams" link={x => `/admin/team/${p.id}/${x.id}`} data={rows}>
      <td key="swap" center>
        {row => swapButton(p, row, group, seedOf(row))}
      </td>
      <td key="delete" center>
        {row => (
          <Button
            negative
            size="mini"
            icon="trash"
            title={p.canDelete ? 'Delete team' : 'Groups or schedules exist'}
            disabled={!p.canDelete || p.isLoading}
            onClick={confirmDelete(p, row)}
          />
        )}
      </td>
    </Table>
  )
}

const Teams = p => (
  <div>
    <div className="fv">
      <h1 className="fg1">Teams - {p.tournament.name}</h1>
      <Button
        primary
        onClick={() => p.history.push(`/admin/team/${p.id}/+${p.newId}`)}
      >
        Add
      </Button>
    </div>
    <hr />
    {p.tournament.groups
      ? p.tournament.groups.map(g => (
          <div className="pt8" key={g[0]}>
            <div className="pv8 fs24 darkgreen">Group {g[0]}</div>
            {teamTable(p, g[1], g[0])}
          </div>
        ))
      : teamTable(p, p.tournament.teams)}
    <hr />
    <Button primary onClick={p.history.goBack}>
      Back
    </Button>
  </div>
)

export default compose(
  connect(tournamentSelector, actions),
  withParams,
  withLoad('players'),
  withLoadForce('tournament'),
  withNewId('tournament.teams'),
  withState('swapFrom', 'setSwapFrom', null),
  withProps(p => ({
    canDelete: canDeleteTeams(p.tournament),
    canSwap: canSwapTeams(p.tournament),
  })),
  withSuccess(
    'tournamentteam', // successSelector matches the lowercased action name
    () => {},
    () => alert('Delete failed. Reload the page to see the current teams.')
  ),
  withSuccess(
    'swapteams',
    p => {
      p.setSwapFrom(null)
      p.getTournament({ id: p.id })
    },
    p => {
      p.setSwapFrom(null)
      alert('Swap failed. Matches may have been played.')
    }
  ),
  withRouter
)(Teams)
