import React from 'react'
import { compose, withProps } from 'recompose'
import { connect } from '@ln613/state'
import actions from 'utils/actions'
import { withLoad, withLoadForce, withParams, withNewId } from '@ln613/compose'
import { tournamentSelector } from 'utils/selectors'
import { isEmpty } from 'utils'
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

const toRow = x => ({
  id: x.id,
  name: teamName(x),
  'Combined Rating': sum(x.players.map(y => +y.tRating || +y.rating)),
  delete: '',
})

// Teams can only be deleted before groups/schedules are generated from them.
const canDeleteTeams = t => !t.groups && isEmpty(t.schedules)

const confirmDelete = (p, row) => e => {
  e.stopPropagation() // the row itself links to the team edit page
  if (window.confirm(`Delete team "${row.name}"?`))
    p.deleteTournamentTeam({ id1: +p.id, id: row.id })
}

const teamTable = (p, teams) => (
  <Table
    name="teams"
    link={x => `/admin/team/${p.id}/${x.id}`}
    data={sortWith(
      [descend(x => x['Combined Rating'])],
      (teams || []).map(toRow)
    )}
  >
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
            {teamTable(p, g[1])}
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
  withProps(p => ({ canDelete: canDeleteTeams(p.tournament) })),
  withSuccess(
    'tournamentteam', // successSelector matches the lowercased action name
    () => {},
    () => alert('Delete failed. Reload the page to see the current teams.')
  ),
  withRouter
)(Teams)
