/*
 * Copyright (C) 2015  Ben Ockmore
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License along
 * with this program; if not, write to the Free Software Foundation, Inc.,
 * 51 Franklin Street, Fifth Floor, Boston, MA 02110-1301 USA.
 */

import _ from 'lodash';
import bookbrainzData from './bookshelf';
import chai from 'chai';
import chaiAsPromised from 'chai-as-promised';
import {truncateTables} from '../lib/util';


chai.use(chaiAsPromised);
const {expect} = chai;
const {
	Editor, EditorType, Gender, Revision, bookshelf
} = bookbrainzData;

const genderAttribs = {
	id: 1,
	name: 'test'
};

const editorTypeAttribs = {
	id: 1,
	label: 'test_type'
};

const editorAttribs = {
	genderId: 1,
	id: 1,
	name: 'bob',
	typeId: 1
};

const editorAttribsWithOptional = _.assign(_.clone(editorAttribs), {
	// countryId: 1,
	genderId: 1
});

describe('Editor model', () => {
	beforeEach(
		() =>
			new Gender(genderAttribs).save(null, {method: 'insert'})
				.then(
					() =>
						new EditorType(editorTypeAttribs)
							.save(null, {method: 'insert'})
				)
	);

	afterEach(function truncate() {
		this.timeout(0); // eslint-disable-line @typescript-eslint/no-invalid-this

		return truncateTables(bookshelf, [
			'bookbrainz.revision',
			'bookbrainz.editor',
			'bookbrainz.editor_type',
			'musicbrainz.gender'
		]);
	});

	it('should return a JSON object with correct keys when saved', () => {
		const editorPromise = new Editor(editorAttribsWithOptional)
			.save(null, {method: 'insert'})
			.then(() => {
				const revisionAttribs = {
					authorId: 1,
					id: 1
				};

				return new Revision(revisionAttribs)
					.save(null, {method: 'insert'});
			})
			.then(
				() =>
					new Editor({id: 1})
						.fetch({
							withRelated: [
								'type',
								'gender',
								'revisions'
							]
						})
			)
			.then((editor) => editor.toJSON());

		return expect(editorPromise).to.eventually.have.all.keys([
			'id', 'name', 'reputation', 'bio',
			'createdAt', 'activeAt', 'typeId', 'gender', 'genderId',
			'areaId', 'revisionsApplied', 'revisionsReverted',
			'totalRevisions', 'type', 'revisions', 'titleUnlockId',
			'metabrainzUserId', 'cachedMetabrainzName', 'privs'
		]);
	});

	describe('OAuth tokens', () => {
		const tokenAttribs = _.assign(_.clone(editorAttribs), {
			metabrainzOauthAccessToken: 'test access token',
			metabrainzOauthRefreshToken: 'test refresh token'
		});

		beforeEach(
			() =>
				new Editor(tokenAttribs).save(null, {method: 'insert'})
					.then(
						() =>
							new Revision({authorId: 1, id: 1})
								.save(null, {method: 'insert'})
					)
		);

		it('should be left out of toJSON', async () => {
			const editor = await new Editor({id: 1}).fetch();

			expect(editor.toJSON()).to.not.have.any.keys([
				'metabrainzOauthAccessToken', 'metabrainzOauthRefreshToken'
			]);
		});

		it('should still be readable through get', async () => {
			const editor = await new Editor({id: 1}).fetch();

			expect(editor.get('metabrainzOauthAccessToken'))
				.to.equal('test access token');
			expect(editor.get('metabrainzOauthRefreshToken'))
				.to.equal('test refresh token');
		});

		it('should be left out of a related author', async () => {
			const revision = await new Revision({id: 1})
				.fetch({withRelated: ['author']});
			const {author} = revision.toJSON();

			expect(author).to.include({id: 1, name: 'bob'});
			expect(author).to.not.have.any.keys([
				'metabrainzOauthAccessToken', 'metabrainzOauthRefreshToken'
			]);
		});
	});
});
