Feature: Undo and redo
  Every change made in the app can be undone with Cmd+Z (Ctrl+Z elsewhere) or the Undo button, as far back as
  the session goes, and redone with Cmd+Shift+Z or Redo. Undoing records the change that puts things back, so
  the server and other devices follow.

  Background:
    Given I have a budget
    And I add the account "Chequing" with a balance of "1000.00"
    And I add the category group "Bills"
    And I add the category "Rent" to "Bills"

  Scenario: An assignment is undone and redone from the keyboard
    When I assign "400.00" to "Rent"
    And I assign "250.00" to "Rent"
    And I press Cmd+Z
    Then "Rent" in "Bills" has "$400.00" assigned, "$0.00" activity and "$400.00" available
    When I press Cmd+Z
    Then "Rent" in "Bills" has "$0.00" assigned, "$0.00" activity and "$0.00" available
    And Ready to Assign is "$1,000.00"
    When I press Cmd+Shift+Z
    Then "Rent" in "Bills" has "$400.00" assigned, "$0.00" activity and "$400.00" available
    And the server stores the phone's "v1.MoneyAssigned"

  Scenario: The Undo and Redo buttons do the same
    When I assign "400.00" to "Rent"
    And I press the "Undo" button
    Then "Rent" in "Bills" has "$0.00" assigned, "$0.00" activity and "$0.00" available
    When I press the "Redo" button
    Then "Rent" in "Bills" has "$400.00" assigned, "$0.00" activity and "$400.00" available
